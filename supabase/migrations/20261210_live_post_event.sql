-- Post-event: reviews with stars, attendee photos (Storage), organizer messages; leaving an event
create table public.live_reviews (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.live_events(id) on delete cascade,
  device_id text not null,
  display_name text not null,
  avatar text not null default '🙂',
  stars int not null check (stars between 1 and 5),
  body text check (char_length(body) <= 400),
  created_at timestamptz not null default now(),
  unique (event_id, device_id)
);
create table public.live_photos (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.live_events(id) on delete cascade,
  device_id text not null,
  display_name text not null,
  url text not null,
  created_at timestamptz not null default now()
);
create index on public.live_reviews (event_id);
create index on public.live_photos (event_id);
alter table public.live_reviews enable row level security;
alter table public.live_photos enable row level security;
create policy "read reviews" on public.live_reviews for select using (true);
create policy "write review" on public.live_reviews for insert with check (true);
create policy "read photos" on public.live_photos for select using (true);
create policy "add photo" on public.live_photos for insert with check (url like 'https://%');

-- Organizer messages are live_messages with kind = 'organizer'
alter table public.live_messages drop constraint live_messages_kind_check;
alter table public.live_messages add constraint live_messages_kind_check check (kind in ('chat','alert','system','organizer'));

-- Leaving an event (demo crowd rows are protected)
create policy "leave event" on public.live_participants for delete using (device_id not like 'seed-%');

-- Attendee photo uploads
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('live-photos', 'live-photos', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do nothing;
create policy "upload live photos" on storage.objects for insert to anon, authenticated with check (bucket_id = 'live-photos');

alter publication supabase_realtime add table public.live_reviews, public.live_photos;
