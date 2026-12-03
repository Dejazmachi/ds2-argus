-- Paste into the Supabase SQL editor, or ask Claude to write the next migration.
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  value numeric,
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now()
);

alter table public.items enable row level security;

-- Hackathon default: anyone can read and insert. Tighten before real users.
create policy "public read" on public.items for select using (true);
create policy "public insert" on public.items for insert with check (true);
