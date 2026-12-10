import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { L } from './lib/i18n'
import { money, phaseOf, splitMs } from './lib/time'
import { Face } from './lib/face'
import { Logo } from './screens'

// Big screen for the venue TV: everything happening at the event, live
export function Venue({ ev, t, lang, now, live, onBack }) {
  const [shout, setShout] = useState(null)
  const [qr, setQr] = useState('')
  const appUrl = location.origin + location.pathname

  useEffect(() => { QRCode.toDataURL(appUrl, { margin: 1, width: 220, color: { dark: '#08060D', light: '#FAECFF' } }).then(setQr) }, [appUrl])

  // New shout-outs take over the screen and are spoken out loud
  useEffect(() => {
    const a = live.lastAlert
    if (!a) return
    setShout(a)
    try {
      speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(`${a.display_name}: ${a.body}`)
      u.lang = { es: 'es-AR', en: 'en-US', pt: 'pt-BR' }[lang]
      speechSynthesis.speak(u)
    } catch { /* no speech support */ }
    const id = setTimeout(() => setShout(null), 7000)
    return () => clearTimeout(id)
  }, [live.lastAlert, lang])

  const ph = phaseOf(ev, now)
  const left = splitMs(new Date(ev.starts_at).getTime() - now)
  const arrived = live.participants.filter((p) => p.status === 'arrived')
  const poll = live.polls.find((p) => p.active)
  const votes = poll ? live.votes.filter((v) => v.poll_id === poll.id) : []
  const chat = live.messages.filter((m) => m.kind === 'chat')
  const shouts = live.messages.filter((m) => m.kind === 'alert').slice(-3).reverse()
  const revenue = live.orders.reduce((s, o) => s + Number(o.total), 0)
  const clock = new Date(now).toLocaleTimeString({ es: 'es-AR', en: 'en-US', pt: 'pt-BR' }[lang], { hour: '2-digit', minute: '2-digit', hour12: false })
  const avg = live.reviews.length ? (live.reviews.reduce((s, r) => s + r.stars, 0) / live.reviews.length).toFixed(1) : '–'

  const STATS = [
    ['👥', live.participants.length, t.vGoing],
    ['📍', arrived.length, t.atVenue],
    ['🍹', live.orders.length, t.vOrders],
    ['🎵', live.songs.length, t.vSongs],
    ['📊', votes.length, t.votes],
    ['💬', chat.length, t.vMsgs],
  ]

  return (
    <div className="venue">
      <header className="v-hero" style={{ backgroundImage: `url(${ev.cover_url})` }}>
        <div className="v-hero-shade" />
        <div className="v-hero-in">
          <div className="v-brand"><Logo /><button className="btn-ghost" onClick={onBack}>📱 {t.venueBack}</button></div>
          <div className="v-title">
            <span className="kicker">{ev.venue_name} · {ev.organizer_name}</span>
            <h1>{L(ev.title, lang)}</h1>
            <p>{L(ev.tagline, lang)}</p>
          </div>
          <div className="v-clock">
            <b>{clock}</b>
            {ph === 'live' ? <span className="v-live">● {t.live}</span> : ph === 'post' ? <span>{t.ended}</span>
              : <span>{t.startsIn} {left.d > 0 && `${left.d}${t.days} `}{left.h}:{String(left.m).padStart(2, '0')}:{String(left.s).padStart(2, '0')}</span>}
          </div>
        </div>
      </header>

      <div className="v-stats">
        {STATS.map(([ic, n, lbl]) => <div key={lbl} className="v-stat"><span>{ic}</span><b>{n}</b><small>{lbl}</small></div>)}
        <div className="v-stat"><span>💰</span><b>{money(revenue)}</b><small>{t.vSales}</small></div>
        <div className="v-stat"><span>⭐</span><b>{avg}</b><small>{t.reviews}</small></div>
      </div>

      <div className="v-grid">
        <section className="v-card">
          <span className="kicker">🎵 {t.nowPlaying}</span>
          {live.songs.slice(0, 6).map((s, i) => (
            <div key={s.id} className={`v-song ${i === 0 ? 'top' : ''}`}>
              <b>{i + 1}</b><Face id={s.device_id} size={34} /><span>{s.title}<small>{s.artist} · {s.display_name}</small></span><em>▲ {s.votes}</em>
            </div>
          ))}
          {poll && (<>
            <span className="kicker" style={{ marginTop: 12 }}>📊 {L(poll.question, lang)}</span>
            {poll.options.map((o, i) => {
              const n = votes.filter((v) => v.option_idx === i).length
              const pct = votes.length ? Math.round((n / votes.length) * 100) : 0
              return <div key={i} className="v-bar"><i style={{ width: pct + '%' }} /><span>{L(o, lang)}</span><b>{pct}%</b></div>
            })}
          </>)}
        </section>

        <section className="v-card">
          <span className="kicker">🍹 {t.ordersFeed}</span>
          {live.orders.slice(0, 6).map((o, i) => (
            <div key={o.id} className="v-order">
              <Face id={o.device_id} size={32} />
              <span>{o.items.map((x) => `${x.qty}× ${x.emoji} ${x.name}`).join(', ')}<small>{o.display_name}</small></span>
              <b>{money(o.total)}</b>
              <em className={i === 0 ? 'prep' : 'ready'}>{i === 0 ? t.vPreparing : t.vReady}</em>
            </div>
          ))}
          <span className="kicker" style={{ marginTop: 12 }}>🧾 {t.vMenu}</span>
          <div className="v-menu">
            {live.menu.map((m) => <div key={m.id}><span>{m.emoji} {L(m.name, lang)}</span><b>{money(m.price)}</b></div>)}
          </div>
        </section>

        <section className="v-card">
          <span className="kicker">📍 {t.vWho} · {arrived.length}</span>
          <div className="v-faces">
            {arrived.map((p) => <div key={p.id}><Face id={p.device_id} size={54} ring="#3ee08f" /><small>{p.display_name}</small></div>)}
            {live.participants.filter((p) => p.status !== 'arrived').slice(0, 8).map((p) => <div key={p.id} className="dim"><Face id={p.device_id} size={54} /><small>{p.display_name}</small></div>)}
          </div>
          <span className="kicker" style={{ marginTop: 12 }}>📣 {t.vShouts}</span>
          {shouts.length ? shouts.map((m) => <p key={m.id} className="v-shout-row"><Face id={m.device_id} size={28} /><span><b>{m.body}</b><small>{m.display_name}</small></span></p>)
            : <p className="muted">{t.shoutHint}</p>}
        </section>

        <aside className="v-card v-join">
          {qr && <img src={qr} alt="QR" />}
          <b>{t.vScan}</b>
          <small className="muted">{t.vScanSub}</small>
          {live.photos.length > 0 && (<>
            <span className="kicker" style={{ marginTop: 10 }}>📸 {t.attendeePhotos}</span>
            <div className="v-photos">{live.photos.slice(0, 4).map((p) => <img key={p.id} src={p.url} alt="" />)}</div>
          </>)}
        </aside>
      </div>

      <footer className="v-ticker">
        <div className="v-ticker-in">
          {[...chat.slice(-10), ...chat.slice(-10)].map((m, i) => <span key={m.id + i}><b>{m.display_name}:</b> {m.body}</span>)}
        </div>
      </footer>

      {shout && (
        <div className="v-shout" key={shout._t}>
          <Face id={shout.device_id} size={120} ring="#CA00FF" />
          <p>{shout.body}</p>
          <small>📣 {shout.display_name}</small>
        </div>
      )}
    </div>
  )
}
