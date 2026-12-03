-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor.
-- Aman dijalankan ulang (idempoten).

create extension if not exists pgcrypto;

-- =========================================================
-- Jadwal (template mingguan per user)
-- =========================================================
create table if not exists public.schedule_events (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  category text not null default 'lainnya'
    check (category in ('kerja','kuliah','olahraga','istirahat','sosial','lainnya')),
  emoji text not null default '✨',
  day smallint not null check (day between 0 and 6),
  start_minute smallint not null check (start_minute between 0 and 1439),
  duration smallint not null check (duration between 5 and 720),
  kind text not null check (kind in ('fixed','flexible')),
  allow_move boolean not null default true,
  priority smallint not null default 2 check (priority between 1 and 3),
  window_days smallint[],
  window_from smallint check (window_from is null or window_from between 0 and 1440),
  window_to smallint check (window_to is null or window_to between 0 and 1440),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.schedule_events enable row level security;

drop policy if exists "schedule_events_select_own" on public.schedule_events;
create policy "schedule_events_select_own"
  on public.schedule_events for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "schedule_events_insert_own" on public.schedule_events;
create policy "schedule_events_insert_own"
  on public.schedule_events for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "schedule_events_update_own" on public.schedule_events;
create policy "schedule_events_update_own"
  on public.schedule_events for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "schedule_events_delete_own" on public.schedule_events;
create policy "schedule_events_delete_own"
  on public.schedule_events for delete
  to authenticated
  using (auth.uid() = user_id);

create index if not exists schedule_events_user_day_idx
  on public.schedule_events (user_id, day);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists schedule_events_touch on public.schedule_events;
create trigger schedule_events_touch
  before update on public.schedule_events
  for each row execute function public.touch_updated_at();

-- =========================================================
-- Riwayat rekomendasi (untuk evaluasi & belajar preferensi)
-- =========================================================
create table if not exists public.plan_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  instruction text,
  source text not null default 'local',
  model text,
  plans jsonb not null default '[]'::jsonb,
  chosen_plan_id text,
  applied_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.plan_runs enable row level security;

drop policy if exists "plan_runs_select_own" on public.plan_runs;
create policy "plan_runs_select_own"
  on public.plan_runs for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "plan_runs_insert_own" on public.plan_runs;
create policy "plan_runs_insert_own"
  on public.plan_runs for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "plan_runs_update_own" on public.plan_runs;
create policy "plan_runs_update_own"
  on public.plan_runs for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists plan_runs_user_created_idx
  on public.plan_runs (user_id, created_at desc);

-- Supabase kadang menyimpan cache skema. Paksa reload setelah DDL.
notify pgrst, 'reload schema';
