# Mappy Live — Immersive Events

> Built in 90 minutes at **Supabase Builder Day · Rosario** (Dec 10, 2026).

**Mappy Live** turns any event into an experience that starts the moment you decide to go.
It is a new product born inside [Mappy](https://mappy.com.ar), the platform that gets Rosario off the screen and out into the city.

## The flow

1. **Synopsis** — pick an event and get a short, cinematic teaser built to hook you.
2. **Join** — tap *Join the event* and you *travel* into it (warp transition).
3. **Before** — a sticky widget follows you everywhere: live countdown, "about to start" alerts, date, venue, directions, who's going, photos and host tips (outfit, what to bring).
4. **During** — when your location enters the venue geofence, on-site mode unlocks:
   - 🍹 order drinks & food from your phone
   - 🎵 suggest tracks and upvote the queue
   - 📊 live polls
   - 💬 chat with other attendees
   - 📺 watch the live stream
   - 📣 shout-outs read out loud at the venue
   Each module is switched on/off by the organizer.
5. **After** — next stage (shared album, ratings, people you met).

## 🧪 Simulator (for judges)

You don't need to be in Rosario. The simulator panel lets you jump in time (−3 days, −1h, −10 min, live, ended), move your location (home → on the way → at the venue, or real GPS) and **simulate a crowd** that writes real rows to Supabase so you can watch Realtime bring the venue to life.

## Languages

🇦🇷 Español · 🇺🇸 English · 🇧🇷 Português — UI *and* event content (stored as per-language `jsonb`).

## Supabase

- **Postgres** — `live_events`, `live_participants`, `live_menu_items`, `live_orders`, `live_songs`, `live_polls`, `live_poll_votes`, `live_messages` ([migration](supabase/migrations/20261210_live_schema.sql), [seed](supabase/seed.sql))
- **Realtime** — participants, orders, songs, poll votes, chat and shout-outs stream to every connected device
- **RLS** on every table; writes limited to inserts, song upvotes through a `security definer` RPC
- Client: `@supabase/supabase-js` with the publishable key

## Stack

Vite · React · Supabase · GitHub Pages

## Run locally

```bash
npm install
npm run dev
```
