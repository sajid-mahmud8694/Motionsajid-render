-- Motion Sajid v2.0 — Hardened Supabase PostgreSQL Schema
-- Zero public access (explicit DENY-ALL RLS with WITH CHECK false for anon/authenticated).
-- Only your server-side Vercel backend using SUPABASE_SERVICE_ROLE_KEY can read/write.

create table if not exists public.ms_users (
  id text primary key,
  name text not null,
  email text not null unique,
  whatsapp text not null default '',
  password_hash text not null,
  license_key text not null unique,
  status text not null default 'pending' check (status in ('pending', 'approved', 'disapproved')),
  machine_code text,
  created_at timestamptz not null default now()
);

create table if not exists public.ms_devices (
  id text primary key,
  name text not null,
  email text not null,
  whatsapp text not null default '',
  machine_code text not null unique,
  status text not null default 'pending' check (status in ('pending', 'approved', 'disapproved')),
  created_at timestamptz not null default now()
);

create table if not exists public.ms_settings (
  id text primary key,
  owner_name text not null default 'Sajid',
  owner_whatsapp text not null default '+88016502012472'
);

alter table public.ms_users enable row level security;
alter table public.ms_devices enable row level security;
alter table public.ms_settings enable row level security;

-- Explicit deny-all policies for anon & authenticated client roles (no USING (true)!)
drop policy if exists "deny_all_ms_users" on public.ms_users;
create policy "deny_all_ms_users" on public.ms_users for all to anon, authenticated using (false) with check (false);

drop policy if exists "deny_all_ms_devices" on public.ms_devices;
create policy "deny_all_ms_devices" on public.ms_devices for all to anon, authenticated using (false) with check (false);

drop policy if exists "deny_all_ms_settings" on public.ms_settings;
create policy "deny_all_ms_settings" on public.ms_settings for all to anon, authenticated using (false) with check (false);
