-- Mappy Live: immersive event experience (pre / during / post)
-- All content fields that the user reads are jsonb keyed by language: {"es":..,"en":..,"pt":..}

create table public.live_events (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title jsonb not null,
  tagline jsonb not null,
  synopsis jsonb not null,
  category text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  venue_name text not null,
  address text not null,
  lat double precision not null,
  lng double precision not null,
  geofence_m int not null default 150,
  cover_url text,
  photos jsonb not null default '[]',
  organizer_name text not null,
  dress_code jsonb,
  bring jsonb,
  organizer_notes jsonb,
  features jsonb not null default '{"menu":true,"music":true,"polls":true,"chat":true,"stream":true,"alerts":true}',
  stream_url text,
  created_at timestamptz not null default now()
);
comment on table public.live_events is 'Mappy Live: eventos con experiencia inmersiva (pre, durante, post).';

create table public.live_participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.live_events(id) on delete cascade,
  device_id text not null,
  display_name text not null,
  avatar text not null default '🙂',
  status text not null default 'joined' check (status in ('joined','arrived')),
  joined_at timestamptz not null default now(),
  arrived_at timestamptz,
  unique (event_id, device_id)
);

create table public.live_menu_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.live_events(id) on delete cascade,
  name jsonb not null,
  emoji text not null,
  price numeric(10,2) not null,
  sort int not null default 0
);

create table public.live_orders (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.live_events(id) on delete cascade,
  device_id text not null,
  display_name text not null,
  items jsonb not null,
  total numeric(10,2) not null,
  status text not null default 'received' check (status in ('received','preparing','ready')),
  created_at timestamptz not null default now()
);

create table public.live_songs (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.live_events(id) on delete cascade,
  device_id text not null,
  display_name text not null,
  title text not null check (char_length(title) between 1 and 120),
  artist text check (char_length(artist) <= 120),
  votes int not null default 1,
  created_at timestamptz not null default now()
);

create table public.live_polls (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.live_events(id) on delete cascade,
  question jsonb not null,
  options jsonb not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.live_poll_votes (
  poll_id uuid not null references public.live_polls(id) on delete cascade,
  device_id text not null,
  option_idx int not null,
  created_at timestamptz not null default now(),
  primary key (poll_id, device_id)
);

create table public.live_messages (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.live_events(id) on delete cascade,
  device_id text not null,
  display_name text not null,
  avatar text not null default '🙂',
  kind text not null default 'chat' check (kind in ('chat','alert','system')),
  body text not null check (char_length(body) between 1 and 280),
  created_at timestamptz not null default now()
);

create index on public.live_participants (event_id);
create index on public.live_orders (event_id);
create index on public.live_songs (event_id);
create index on public.live_polls (event_id);
create index on public.live_messages (event_id, created_at);

-- Song upvote without exposing UPDATE on the table
create or replace function public.live_upvote_song(p_song uuid)
returns void language sql security definer set search_path = public as $$
  update public.live_songs set votes = votes + 1 where id = p_song;
$$;
grant execute on function public.live_upvote_song(uuid) to anon, authenticated;

-- RLS: public demo (no login). Everyone reads; anon can insert participation content.
alter table public.live_events enable row level security;
alter table public.live_participants enable row level security;
alter table public.live_menu_items enable row level security;
alter table public.live_orders enable row level security;
alter table public.live_songs enable row level security;
alter table public.live_polls enable row level security;
alter table public.live_poll_votes enable row level security;
alter table public.live_messages enable row level security;

create policy "read events" on public.live_events for select using (true);
create policy "read menu" on public.live_menu_items for select using (true);
create policy "read polls" on public.live_polls for select using (true);
create policy "read participants" on public.live_participants for select using (true);
create policy "join event" on public.live_participants for insert with check (true);
create policy "update own presence" on public.live_participants for update using (true) with check (status in ('joined','arrived'));
create policy "read orders" on public.live_orders for select using (true);
create policy "place order" on public.live_orders for insert with check (total >= 0);
create policy "read songs" on public.live_songs for select using (true);
create policy "suggest song" on public.live_songs for insert with check (votes = 1);
create policy "read votes" on public.live_poll_votes for select using (true);
create policy "vote" on public.live_poll_votes for insert with check (true);
create policy "read messages" on public.live_messages for select using (true);
create policy "post message" on public.live_messages for insert with check (kind in ('chat','alert'));

-- Realtime
alter publication supabase_realtime add table public.live_participants, public.live_orders, public.live_songs, public.live_poll_votes, public.live_messages, public.live_polls;
