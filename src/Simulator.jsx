import { supabase } from './lib/supabase'

const CROWD = [
  ['Sofi', '🌻'], ['Juanma', '🎧'], ['Caro', '🦋'], ['Nico', '🛹'], ['Lu', '🌙'], ['Tomi', '🔥'], ['Agus', '🍀'], ['Meli', '🎈'],
]
const LINES = ['¡Qué atardecer! 🌅', 'This DJ is unreal', 'Alguien en la barra? 🍺', 'Que temazo 🔥', 'Bora dançar!', 'Estoy cerca del escenario', 'Best night in Rosario 💜', 'Pedí papas, ¿comparto?']
const SONGS = [['Tití Me Preguntó', 'Bad Bunny'], ['Music Sounds Better With You', 'Stardust'], ['Cuando Pase el Temblor', 'Soda Stereo'], ['Midnight City', 'M83']]
const pick = (a) => a[Math.floor(Math.random() * a.length)]

// Writes realistic activity into Supabase so Realtime shows a living venue
export async function simulateCrowd(ev, live) {
  const [name, av] = pick(CROWD)
  const dev = 'crowd-' + Math.random().toString(36).slice(2, 8)
  const ops = [
    supabase.from('live_messages').insert({ event_id: ev.id, device_id: dev, display_name: name, avatar: av, body: pick(LINES) }),
  ]
  if (ev.features?.menu && live.menu.length) {
    const it = pick(live.menu)
    ops.push(supabase.from('live_orders').insert({ event_id: ev.id, device_id: dev, display_name: name, items: [{ name: it.name.en, emoji: it.emoji, qty: 1, price: it.price }], total: it.price }))
  }
  if (ev.features?.music) {
    if (live.songs.length && Math.random() < 0.6) ops.push(supabase.rpc('live_upvote_song', { p_song: pick(live.songs).id }))
    else { const [ti, ar] = pick(SONGS); ops.push(supabase.from('live_songs').insert({ event_id: ev.id, device_id: dev, display_name: name, title: ti, artist: ar })) }
  }
  const poll = live.polls.find((p) => p.active)
  if (poll) ops.push(supabase.from('live_poll_votes').insert({ poll_id: poll.id, device_id: dev, option_idx: Math.floor(Math.random() * poll.options.length) }))
  await Promise.all(ops)
  // Seed crowd members check in at the venue
  const waiting = live.participants.filter((p) => p.device_id.startsWith('seed-') && p.status === 'joined')
  if (waiting.length) await supabase.from('live_participants').update({ status: 'arrived', arrived_at: new Date().toISOString() }).eq('id', pick(waiting).id)
}

export function Simulator({ t, ev, sim, setSim, onCrowd, onVenue, open, setOpen }) {
  const start = ev ? new Date(ev.starts_at).getTime() : 0
  const end = ev ? new Date(ev.ends_at).getTime() : 0
  const jump = (target, k) => setSim((s) => ({ ...s, offset: target - Date.now(), tkey: k }))
  const T = [
    ['t3d', start - 3 * 86400000 + 60000, 'pre'],
    ['t1h', start - 3600000, 'pre'],
    ['t10', start - 10 * 60000 - 5000, 'soon'],
    ['tLive', start + 60000, 'live'],
    ['tPost', end + 60000, 'post'],
  ]
  return (
    <aside className={`sim ${open ? 'open' : ''}`}>
      <button className="sim-toggle" onClick={() => setOpen(!open)}>🧪 {t.sim}</button>
      <div className="sim-body">
        <h3>🧪 {t.sim}</h3>
        <p className="muted small">{t.simHint}</p>
        {ev && (
          <>
            <b className="small">⏱ {t.simTime}</b>
            <div className="sim-row">
              {T.map(([k, at]) => (
                <button key={k} className={sim.tkey === k ? 'on' : ''} onClick={() => jump(at, k)}>{t[k]}</button>
              ))}
            </div>
            <b className="small">📍 {t.simPlace}</b>
            <div className="sim-row">
              {[['home', t.home], ['way', t.way], ['there', t.there], ['gps', t.realGps]].map(([k, lbl]) => (
                <button key={k} className={sim.place === k ? 'on' : ''} onClick={() => setSim((s) => ({ ...s, place: k }))}>{lbl}</button>
              ))}
            </div>
            <div className="sim-row">
              <button className="crowd" onClick={onCrowd}>👥 {t.crowd}</button>
              <button onClick={() => setSim({ offset: 0, place: 'home' })}>↺ {t.reset}</button>
            </div>
            <div className="sim-row">
              <button className="venue-btn" onClick={onVenue}>📺 {t.venue}</button>
            </div>
          </>
        )}
      </div>
    </aside>
  )
}
