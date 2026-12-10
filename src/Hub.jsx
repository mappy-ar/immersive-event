import { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'
import { L } from './lib/i18n'
import { fmtDate, fmtDist, money, phaseOf } from './lib/time'

export function Hub({ ev, t, lang, now, me, live, dist, arrived, tab, setTab, onBack }) {
  const ph = phaseOf(ev, now)
  return (
    <div className="screen hub">
      <div className="hub-top" style={{ backgroundImage: `url(${ev.cover_url})` }}>
        <button className="ghost back" onClick={onBack}>← {t.back}</button>
        <div className="syn-grad" />
        <h2>{L(ev.title, lang)}</h2>
      </div>
      <nav className="tabs">
        {['pre', 'during', 'post'].map((k) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {t[k]}{k === 'during' && arrived && <span className="dot-live" />}
          </button>
        ))}
      </nav>
      <div className="hub-body">
        {tab === 'pre' && <Pre ev={ev} t={t} lang={lang} live={live} />}
        {tab === 'during' && (arrived && ph !== 'post'
          ? <During ev={ev} t={t} lang={lang} me={me} live={live} />
          : <Locked t={t} dist={dist} />)}
        {tab === 'post' && <Post t={t} />}
      </div>
    </div>
  )
}

function Pre({ ev, t, lang, live }) {
  const maps = `https://www.google.com/maps/dir/?api=1&destination=${ev.lat},${ev.lng}`
  return (
    <div className="stack">
      <Info icon="🗓" label={t.when} value={fmtDate(ev.starts_at, lang)} />
      <Info icon="📍" label={t.where} value={<>{ev.venue_name}<br /><span className="muted small">{ev.address}</span></>}
        action={<a className="pill link" href={maps} target="_blank" rel="noreferrer">{t.directions} ↗</a>} />
      <Info icon="🎤" label={t.organizer} value={ev.organizer_name} />
      {ev.organizer_notes && <div className="card note"><b>💬 {t.notes}</b><p>{L(ev.organizer_notes, lang)}</p></div>}
      <div className="grid2">
        {ev.dress_code && <div className="card"><b>👕 {t.dress}</b><p>{L(ev.dress_code, lang)}</p></div>}
        {ev.bring && <div className="card"><b>🎒 {t.bring}</b><ul>{(L(ev.bring, lang) || []).map((x) => <li key={x}>{x}</li>)}</ul></div>}
      </div>
      <div className="card">
        <b>👥 {t.people} · {live.participants.length}</b>
        <div className="people">
          {live.participants.map((p) => (
            <span key={p.id} className={`person ${p.status}`}>{p.avatar}<small>{p.display_name}</small></span>
          ))}
        </div>
      </div>
      {ev.photos?.length > 0 && (
        <div>
          <b className="h-sec">📸 {t.photos}</b>
          <div className="photos">{ev.photos.map((u) => <img key={u} src={u} alt="" loading="lazy" />)}</div>
        </div>
      )}
    </div>
  )
}

function Info({ icon, label, value, action }) {
  return (
    <div className="card info">
      <span className="info-ic">{icon}</span>
      <div className="grow"><span className="muted small">{label}</span><div>{value}</div></div>
      {action}
    </div>
  )
}

function Locked({ t, dist }) {
  return (
    <div className="locked">
      <div className="radar"><i /><i /><i /><span>📍</span></div>
      <h3>{t.lockedTitle}</h3>
      <p className="muted">{t.lockedBody}</p>
      {dist && <p className="pill big">{t.distance} {dist}</p>}
    </div>
  )
}

function Post({ t }) {
  return (
    <div className="locked">
      <div className="big-emoji">💜</div>
      <h3>{t.postTitle}</h3>
      <p className="muted">{t.postBody}</p>
    </div>
  )
}

const MODS = ['menu', 'music', 'polls', 'chat', 'stream', 'alerts']
const MOD_IC = { menu: '🍹', music: '🎵', polls: '📊', chat: '💬', stream: '📺', alerts: '📣' }

function During({ ev, t, lang, me, live }) {
  const mods = MODS.filter((m) => ev.features?.[m])
  const [mod, setMod] = useState(mods[0])
  return (
    <div className="stack">
      <div className="arrived-banner">✨ {t.arrived}</div>
      <div className="mods">
        {mods.map((m) => (
          <button key={m} className={mod === m ? 'on' : ''} onClick={() => setMod(m)}>
            <span>{MOD_IC[m]}</span>{t[m]}
          </button>
        ))}
      </div>
      {mod === 'menu' && <Menu t={t} lang={lang} me={me} ev={ev} live={live} />}
      {mod === 'music' && <Music t={t} me={me} ev={ev} live={live} />}
      {mod === 'polls' && <Polls t={t} lang={lang} me={me} live={live} />}
      {mod === 'chat' && <Chat t={t} me={me} ev={ev} live={live} />}
      {mod === 'stream' && <Stream ev={ev} />}
      {mod === 'alerts' && <Alerts t={t} me={me} ev={ev} />}
    </div>
  )
}

function Menu({ t, lang, me, ev, live }) {
  const [cart, setCart] = useState({})
  const [ok, setOk] = useState(false)
  const total = live.menu.reduce((s, i) => s + (cart[i.id] || 0) * i.price, 0)
  const add = (id, n) => setCart((c) => ({ ...c, [id]: Math.max(0, (c[id] || 0) + n) }))
  const send = async () => {
    const items = live.menu.filter((i) => cart[i.id]).map((i) => ({ name: L(i.name, lang), emoji: i.emoji, qty: cart[i.id], price: i.price }))
    if (!items.length) return
    await supabase.from('live_orders').insert({ event_id: ev.id, device_id: me.device, display_name: me.name, items, total })
    setCart({}); setOk(true); setTimeout(() => setOk(false), 3500)
  }
  const mine = live.orders.filter((o) => o.device_id === me.device)
  return (
    <div className="stack">
      {live.menu.map((i) => (
        <div key={i.id} className="card row between">
          <span className="menu-name">{i.emoji} {L(i.name, lang)}<small className="muted"> {money(i.price)}</small></span>
          <span className="stepper">
            <button onClick={() => add(i.id, -1)}>−</button><b>{cart[i.id] || 0}</b><button onClick={() => add(i.id, 1)}>+</button>
          </span>
        </div>
      ))}
      <button className="cta" disabled={!total} onClick={send}>{t.order} · {money(total)}</button>
      {ok && <div className="toast-in">✅ {t.orderSent}</div>}
      {mine.length > 0 && (
        <div className="card"><b>{t.yourOrders}</b>
          {mine.map((o) => <p key={o.id} className="small">{o.items.map((x) => `${x.qty}× ${x.emoji}`).join('  ')} — {money(o.total)} <span className="pill">{o.status}</span></p>)}
        </div>
      )}
    </div>
  )
}

function Music({ t, me, ev, live }) {
  const [title, setTitle] = useState(''); const [artist, setArtist] = useState('')
  const [up, setUp] = useState({})
  const send = async () => {
    if (!title.trim()) return
    await supabase.from('live_songs').insert({ event_id: ev.id, device_id: me.device, display_name: me.name, title: title.trim(), artist: artist.trim() || null })
    setTitle(''); setArtist('')
  }
  const vote = async (id) => {
    if (up[id]) return
    setUp((u) => ({ ...u, [id]: true }))
    await supabase.rpc('live_upvote_song', { p_song: id })
  }
  return (
    <div className="stack">
      <div className="card stack">
        <b>🎵 {t.suggest}</b>
        <input className="input" placeholder={t.songPh} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
        <input className="input" placeholder={t.artistPh} value={artist} maxLength={120} onChange={(e) => setArtist(e.target.value)} />
        <button className="cta" onClick={send}>{t.suggest}</button>
      </div>
      <b className="h-sec">{t.queue}</b>
      {live.songs.map((s, i) => (
        <div key={s.id} className="card row between song">
          <span><b className="rank">#{i + 1}</b> {s.title} <small className="muted">{s.artist}</small></span>
          <button className={`vote ${up[s.id] ? 'on' : ''}`} onClick={() => vote(s.id)}>▲ {s.votes}</button>
        </div>
      ))}
    </div>
  )
}

function Polls({ t, lang, me, live }) {
  return (
    <div className="stack">
      {live.polls.filter((p) => p.active).map((p) => {
        const vs = live.votes.filter((v) => v.poll_id === p.id)
        const mine = vs.find((v) => v.device_id === me.device)
        return (
          <div key={p.id} className="card stack">
            <b>📊 {L(p.question, lang)}</b>
            {p.options.map((o, i) => {
              const n = vs.filter((v) => v.option_idx === i).length
              const pct = vs.length ? Math.round((n / vs.length) * 100) : 0
              return (
                <button key={i} className={`poll-opt ${mine?.option_idx === i ? 'on' : ''}`} disabled={!!mine}
                  onClick={() => supabase.from('live_poll_votes').insert({ poll_id: p.id, device_id: me.device, option_idx: i })}>
                  <span className="bar" style={{ width: mine ? pct + '%' : 0 }} />
                  <span className="lbl">{L(o, lang)}</span>{mine && <span className="pct">{pct}%</span>}
                </button>
              )
            })}
            <small className="muted">{vs.length} {t.votes}{mine ? ' · ' + t.voted : ''}</small>
          </div>
        )
      })}
    </div>
  )
}

function Chat({ t, me, ev, live }) {
  const [txt, setTxt] = useState('')
  const msgs = useMemo(() => live.messages.slice(-40), [live.messages])
  useEffect(() => { document.getElementById('chat-end')?.scrollIntoView({ behavior: 'smooth' }) }, [msgs.length])
  const send = async (e) => {
    e.preventDefault()
    if (!txt.trim()) return
    await supabase.from('live_messages').insert({ event_id: ev.id, device_id: me.device, display_name: me.name, avatar: me.avatar, body: txt.trim().slice(0, 280) })
    setTxt('')
  }
  return (
    <div className="chat">
      <div className="chat-list">
        {msgs.map((m) => (
          <div key={m.id} className={`msg ${m.device_id === me.device ? "me" : ""} k-${m.kind}`}>
            <span className="av">{m.avatar}</span>
            <div><small>{m.display_name}</small><p>{m.kind === 'alert' ? '📣 ' : ''}{m.body}</p></div>
          </div>
        ))}
        <div id="chat-end" />
      </div>
      <form className="row gap" onSubmit={send}>
        <input className="input grow" placeholder={t.say} value={txt} maxLength={280} onChange={(e) => setTxt(e.target.value)} />
        <button className="cta sm">{t.send}</button>
      </form>
    </div>
  )
}

function Stream({ ev }) {
  if (!ev.stream_url) return null
  return (
    <div className="stream">
      <iframe src={ev.stream_url + '?autoplay=1&mute=1'} title="live" allow="autoplay; encrypted-media" allowFullScreen />
      <span className="live-tag">● LIVE</span>
    </div>
  )
}

function Alerts({ t, me, ev }) {
  const [txt, setTxt] = useState('')
  const [sent, setSent] = useState(false)
  const send = async () => {
    if (!txt.trim()) return
    await supabase.from('live_messages').insert({ event_id: ev.id, device_id: me.device, display_name: me.name, avatar: me.avatar, kind: 'alert', body: txt.trim().slice(0, 140) })
    setTxt(''); setSent(true); setTimeout(() => setSent(false), 2500)
  }
  return (
    <div className="card stack">
      <b>📣 {t.alerts}</b>
      <textarea className="input" rows={3} placeholder={t.alertPh} value={txt} maxLength={140} onChange={(e) => setTxt(e.target.value)} />
      <small className="muted">{t.alertHint}</small>
      <button className="cta glow" onClick={send}>{sent ? '✅' : t.alertSend}</button>
    </div>
  )
}

export { fmtDist }
