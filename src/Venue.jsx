import { useEffect, useState } from 'react'
import { L } from './lib/i18n'
import { money, phaseOf, splitMs } from './lib/time'
import { Logo } from './screens'

// Big screen for the venue TV: shout-outs read aloud, track queue, bar orders, live poll, chat
export function Venue({ ev, t, lang, now, live, onBack }) {
  const [shout, setShout] = useState(null)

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
  const here = live.participants.filter((p) => p.status === 'arrived').length
  const poll = live.polls.find((p) => p.active)
  const votes = poll ? live.votes.filter((v) => v.poll_id === poll.id) : []
  const chat = live.messages.filter((m) => m.kind === 'chat').slice(-6)

  return (
    <div className="venue">
      <header className="v-head">
        <Logo />
        <div className="v-title">
          <h1>{L(ev.title, lang)}</h1>
          <span className="muted">{ev.venue_name}</span>
        </div>
        <div className="v-status">
          {ph === 'live' ? <b className="v-live">● {t.live}</b> : ph === 'post' ? <b>{t.ended}</b>
            : <b>{t.startsIn} {left.d > 0 && `${left.d}${t.days} `}{left.h}:{String(left.m).padStart(2, '0')}:{String(left.s).padStart(2, '0')}</b>}
          <span className="pill">📍 {here} {t.atVenue}</span>
        </div>
        <button className="btn-ghost" onClick={onBack}>📱 {t.venueBack}</button>
      </header>

      <div className="v-grid">
        <section className="v-card">
          <span className="kicker">🎵 {t.nowPlaying}</span>
          {live.songs.slice(0, 6).map((s, i) => (
            <div key={s.id} className={`v-song ${i === 0 ? 'top' : ''}`}>
              <b>{i + 1}</b><span>{s.title}<small>{s.artist} · {s.display_name}</small></span><em>▲ {s.votes}</em>
            </div>
          ))}
        </section>

        <section className="v-card">
          <span className="kicker">🍹 {t.ordersFeed}</span>
          {live.orders.slice(0, 7).map((o) => (
            <div key={o.id} className="v-order">
              <span>{o.items.map((x) => `${x.qty}× ${x.emoji}`).join(' ')}</span>
              <span className="muted">{o.display_name}</span>
              <b>{money(o.total)}</b>
            </div>
          ))}
        </section>

        <section className="v-card">
          {poll && (<>
            <span className="kicker">📊 {L(poll.question, lang)}</span>
            {poll.options.map((o, i) => {
              const n = votes.filter((v) => v.option_idx === i).length
              const pct = votes.length ? Math.round((n / votes.length) * 100) : 0
              return (
                <div key={i} className="v-bar"><i style={{ width: pct + '%' }} /><span>{L(o, lang)}</span><b>{pct}%</b></div>
              )
            })}
          </>)}
          <span className="kicker" style={{ marginTop: 18 }}>💬 Chat</span>
          {chat.map((m) => <p key={m.id} className="v-chat"><span>{m.avatar} {m.display_name}</span> {m.body}</p>)}
        </section>
      </div>

      <footer className="v-foot">📣 {t.shoutHint}</footer>

      {shout && (
        <div className="v-shout" key={shout._t}>
          <span>📣</span>
          <p>{shout.body}</p>
          <small>— {shout.display_name}</small>
        </div>
      )}
    </div>
  )
}
