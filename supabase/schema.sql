-- Dye Watch database. The source is ARCHITECTURE.md section 4.
-- After the first deployment, ask a person before you change this file.

create table outlets (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,            -- for example BG-001, never a factory name
  river text not null default 'Buriganga',
  lat double precision not null,
  lng double precision not null,
  created_at timestamptz not null default now()
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid references outlets(id),
  lat double precision not null,
  lng double precision not null,
  taken_at timestamptz not null,
  note text check (char_length(note) <= 300),
  photo_path text not null,             -- path in the private bucket
  photo_hash text not null unique,      -- blocks the same photo twice
  ai_labels jsonb,                      -- exactly what Gemini returned
  ai_model text,
  ai_status text not null default 'pending'
    check (ai_status in ('pending','done','failed')),
  final_labels jsonb,                   -- what the reviewer accepted
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table outlets enable row level security;
alter table reports enable row level security;
-- No public policies on purpose. The browser never reads these tables directly.

-- New Supabase projects give no role access to new tables by default.
-- Our server uses the secret key, which is the service_role. Nobody else gets access.
-- https://supabase.com/changelog/45329
grant usage on schema public to service_role;
grant select, insert, update, delete on outlets, reports to service_role;
