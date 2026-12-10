import { useEffect, useRef, useState } from 'react'
import { L } from './lib/i18n'
import { fmtDate, phaseOf, splitMs } from './lib/time'
import { faceUrl } from './lib/face'

const CAT = { music: '🎶', sport: '🏃', culture: '🎭', food: '🍽️' }

export function EventList({ events, t, lang, onPick, counts }) {
  return (
    <div className="screen list">
      <header className="brandbar">
        <Logo />
        <p className="muted">{t.tagline}</p>
      </header>
      <h2 className="h-sec">{t.upcoming}</h2>
      {events.map((ev) => (
        <button key={ev.id} className="card ev-card" onClick={() => onPick(ev)}>
          <div className="ev-cover" style={{ backgroundImage: `url(${ev.cover_url})` }}>
            <span className="chip">{CAT[ev.category] || '✨'} {fmtDate(ev.starts_at, lang)}</span>
          </div>
          <div className="ev-body">
            <h3>{L(ev.title, lang)}</h3>
            <p className="muted">{L(ev.tagline, lang)}</p>
            <div className="row between">
              <span className="muted small">📍 {ev.venue_name}</span>
              <span className="pill">{counts[ev.id] || 0} {t.going}</span>
            </div>
          </div>
        </button>
      ))}
    </div>
  )
}

export function Synopsis({ ev, t, lang, people, onBack, onJoin, joined }) {
  const [name, setName] = useState('')
  return (
    <div className="screen synopsis">
      <div className="syn-hero" style={{ backgroundImage: `url(${ev.cover_url})` }}>
        <button className="ghost back" onClick={onBack}>← {t.back}</button>
        <div className="syn-grad" />
        <div className="syn-title">
          <span className="accent">{CAT[ev.category]} {ev.organizer_name}</span>
          <h1>{L(ev.title, lang)}</h1>
          <p>{L(ev.tagline, lang)}</p>
        </div>
      </div>
      <div className="syn-body">
        <p className="syn-text">{L(ev.synopsis, lang)}</p>
        <div className="row gap">
          <div className="facepile">
            {people.slice(0, 6).map((p) => <img key={p.id} title={p.display_name} src={faceUrl(p.device_id)} alt="" />)}
          </div>
          <span className="muted">{people.length} {t.going}</span>
        </div>
        <p className="muted small">🗓 {fmtDate(ev.starts_at, lang)} · 📍 {ev.venue_name}</p>
        {!joined && (
          <input className="input" placeholder={t.namePh} aria-label={t.yourName} value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
        )}
        <button className="cta glow" onClick={() => onJoin(name.trim() || 'Guest')}>
          {joined ? t.connected + ' →' : t.join}
        </button>
      </div>
    </div>
  )
}

// The "travel / connect" transition into the event
export function Warp({ ev, t, lang, onDone }) {
  // Keep the latest callback in a ref so the 1s app tick doesn't restart the timer
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const id = setTimeout(() => done.current(), 1500)
    return () => clearTimeout(id)
  }, [])
  return (
    <div className="warp" onClick={onDone}>
      <div className="warp-stars">{Array.from({ length: 60 }).map((_, i) => <i key={i} style={{ '--a': `${i * 6}deg`, '--d': `${(i % 7) * 0.12}s` }} />)}</div>
      <div className="warp-rings">{[0, 1, 2, 3, 4].map((i) => <b key={i} style={{ animationDelay: `${i * 0.35}s` }} />)}</div>
      <div className="warp-text">
        <Logo small />
        <p>{t.joining}</p>
        <h2>{L(ev.title, lang)}</h2>
      </div>
    </div>
  )
}

// Fixed widget: countdown / live status that follows the user everywhere
export function Widget({ ev, t, lang, now, dist, arrived, onOpen }) {
  const ph = phaseOf(ev, now)
  const left = splitMs(new Date(ev.starts_at).getTime() - now)
  return (
    <button className={`widget ph-${ph} ${arrived ? 'arr' : ''}`} onClick={onOpen}>
      <span className="w-dot" />
      <span className="w-title">{L(ev.title, lang)}</span>
      <span className="w-main">
        {ph === 'pre' && <>{t.startsIn} <b>{left.d > 0 && `${left.d}${t.days} `}{left.h}{t.hours} {left.m}{t.mins} {String(left.s).padStart(2, '0')}{t.secs}</b></>}
        {ph === 'soon' && <b>⏰ {t.startingSoon} {left.m}:{String(left.s).padStart(2, '0')}</b>}
        {ph === 'live' && <b>● {t.live}</b>}
        {ph === 'post' && <b>{t.ended}</b>}
      </span>
      {dist != null && ph !== 'post' && <span className="w-dist">{arrived ? '📍 ✓' : `📍 ${dist}`}</span>}
    </button>
  )
}

export function Logo({ small }) {
  return (
    <span className={`logo ${small ? 'sm' : ''}`}>
      <span className="logo-ic">✦</span>mappy<span className="logo-live">LIVE</span>
    </span>
  )
}
