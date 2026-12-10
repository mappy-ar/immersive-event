import { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'
import { L } from './lib/i18n'
import { fmtDist, money, phaseOf } from './lib/time'
import { Game } from './Game'
import { Face } from './lib/face'

const I = {
  cal: 'M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  clock: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  shirt: 'M8 3 3 6l2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 0 1-8 0z',
  users: 'M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 20v-1a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
}
export const Ic = ({ n }) => (
  <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={I[n]} /></svg>
)

export function Hub({ ev, t, lang, now, me, live, dist, arrived, tab, setTab, onBack, onLeave, gameProps }) {
  const ph = phaseOf(ev, now)
  return (
    <div className="screen hub">
      <div className="hub-top">
        <div className="hub-blur" style={{ backgroundImage: `url(${ev.cover_url})` }} />
        <button className="ghost back" onClick={onBack} aria-label={t.back}>←</button>
        <img className="hub-cover" src={ev.cover_url} alt="" />
      </div>
      <div className="hub-head">
        <span className="kicker">{t.cat[ev.category] || ev.category} · {ev.organizer_name}</span>
        <h2>{L(ev.title, lang)}</h2>
        <p className="muted">{L(ev.tagline, lang)}</p>
      </div>
      <nav className="tabs">
        {['pre', 'during', 'post'].map((k) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {t[k]}{k === 'during' && arrived && <span className="dot-live" />}
          </button>
        ))}
      </nav>
      <div className="hub-body">
        {tab === 'pre' && <Pre ev={ev} t={t} lang={lang} live={live} onLeave={onLeave} />}
        {tab === 'during' && (arrived && ph !== 'post'
          ? <Game ev={ev} t={t} lang={lang} me={me} live={live} onExit={() => setTab('pre')} {...gameProps} />
          : <Locked t={t} dist={dist} />)}
        {tab === 'post' && (ph === 'post'
          ? <Post ev={ev} t={t} me={me} live={live} />
          : <div className="locked"><div className="big-emoji">⏳</div><h3>{t.postLocked}</h3><p className="muted">{t.postLockedBody}</p></div>)}
      </div>
    </div>
  )
}

function Pre({ ev, t, lang, live, onLeave }) {
  const maps = `https://www.google.com/maps/dir/?api=1&destination=${ev.lat},${ev.lng}`
  const loc = { es: 'es-AR', en: 'en-US', pt: 'pt-BR' }[lang]
  const d = new Date(ev.starts_at)
  const [done, setDone] = useState({})
  const bring = L(ev.bring, lang) || []
  return (
    <div className="pre">
      <div className="group">
        <div className="g-row"><Ic n="cal" /><span className="cap">{d.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
        <div className="g-row"><Ic n="clock" /><span>{d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit', hour12: false })} hs</span></div>
        <div className="g-row"><Ic n="pin" /><span>{ev.venue_name}<small>{ev.address}</small></span></div>
        <div className="g-row"><Ic n="mic" /><span>{ev.organizer_name}</span></div>
      </div>

      <span className="kicker">{t.directions}</span>
      <div className="map-card">
        <div className="map-art"><span className="map-pin"><Ic n="pin" /></span></div>
        <div className="map-foot">
          <span>{ev.venue_name}<small>{ev.address}</small></span>
          <a className="btn-ghost" href={maps} target="_blank" rel="noreferrer">{t.directions} ↗</a>
        </div>
      </div>

      {ev.organizer_notes && (<><span className="kicker">{t.notes}</span><p className="note-text">{L(ev.organizer_notes, lang)}</p></>)}

      {(ev.dress_code || bring.length > 0) && (
        <>
          <span className="kicker">{t.prep}</span>
          <div className="group">
            {ev.dress_code && <div className="g-row"><Ic n="shirt" /><span>{L(ev.dress_code, lang)}<small>{t.dress}</small></span></div>}
            {bring.map((x) => (
              <button key={x} className={`g-row check ${done[x] ? 'on' : ''}`} onClick={() => setDone((s) => ({ ...s, [x]: !s[x] }))}>
                <span className="box">{done[x] ? '✓' : ''}</span><span>{x}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <span className="kicker">{t.people} · {live.participants.length}</span>
      <div className="people-row">
        {live.participants.map((p) => (
          <span key={p.id} className={`person ${p.status}`}><Face id={p.device_id} size={50} /><small>{p.display_name}</small></span>
        ))}
      </div>

      {ev.photos?.length > 0 && (
        <>
          <span className="kicker">{t.photos}</span>
          <div className="photos">{ev.photos.map((u) => <img key={u} src={u} alt="" loading="lazy" />)}</div>
        </>
      )}
      <button className="leave" onClick={onLeave}>{t.leave}</button>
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

function Post({ ev, t, me, live }) {
  const mine = live.reviews.find((r) => r.device_id === me.device)
  const [stars, setStars] = useState(0)
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const avg = live.reviews.length ? live.reviews.reduce((s, r) => s + r.stars, 0) / live.reviews.length : 0
  const orgMsgs = live.messages.filter((m) => m.kind === 'organizer')
  const send = async () => {
    if (!stars) return
    await supabase.from('live_reviews').insert({ event_id: ev.id, device_id: me.device, display_name: me.name || 'Guest', avatar: me.avatar, stars, body: body.trim().slice(0, 400) || null })
  }
  const upload = async (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    setBusy(true)
    const path = `${ev.id}/${me.device}-${Date.now()}.${(f.name.split('.').pop() || 'jpg').toLowerCase()}`
    const { error } = await supabase.storage.from('live-photos').upload(path, f, { contentType: f.type })
    if (!error) {
      const url = supabase.storage.from('live-photos').getPublicUrl(path).data.publicUrl
      await supabase.from('live_photos').insert({ event_id: ev.id, device_id: me.device, display_name: me.name || 'Guest', url })
    }
    setBusy(false); e.target.value = ''
  }
  return (
    <div className="pre">
      <div className="post-hero"><span className="big-emoji">💜</span><h3>{t.postTitle}</h3></div>

      {orgMsgs.length > 0 && (<>
        <span className="kicker">{t.orgMsgs}</span>
        <div className="group">{orgMsgs.map((m) => <div key={m.id} className="g-row"><Ic n="mic" /><span>{m.body}<small>{m.display_name}</small></span></div>)}</div>
      </>)}

      <span className="kicker">{t.rate}</span>
      {mine ? (
        <div className="group"><div className="g-row"><span className="stars-big">{'★'.repeat(mine.stars)}{'☆'.repeat(5 - mine.stars)}</span><span>{t.thanksReview}</span></div></div>
      ) : (
        <div className="group pad stack">
          <div className="stars">{[1, 2, 3, 4, 5].map((n) => <button key={n} className={n <= stars ? 'on' : ''} onClick={() => setStars(n)} aria-label={`${n}`}>★</button>)}</div>
          <textarea className="input" rows={3} placeholder={t.reviewPh} value={body} maxLength={400} onChange={(e) => setBody(e.target.value)} />
          <button className="cta" disabled={!stars} onClick={send}>{t.sendReview}</button>
        </div>
      )}

      <span className="kicker">{t.reviews} · ★ {avg.toFixed(1)} ({live.reviews.length})</span>
      <div className="group">
        {live.reviews.map((r) => (
          <div key={r.id} className="g-row"><Face id={r.device_id} size={36} /><span><b className="rv-name">{r.display_name} <em>{'★'.repeat(r.stars)}</em></b>{r.body && <small>{r.body}</small>}</span></div>
        ))}
      </div>

      <span className="kicker">{t.attendeePhotos} · {live.photos.length}</span>
      <div className="photo-grid">
        <label className="upload">{busy ? '…' : '＋'}<small>{t.upload}</small><input type="file" accept="image/*" onChange={upload} hidden /></label>
        {live.photos.map((p) => <figure key={p.id}><img src={p.url} alt="" loading="lazy" /><figcaption>{p.display_name}</figcaption></figure>)}
      </div>

      <span className="kicker">{t.people} · {live.participants.length}</span>
      <div className="group">
        {live.participants.map((p) => <div key={p.id} className="g-row"><Face id={p.device_id} size={36} /><span>{p.display_name}<small>{p.status === 'arrived' ? '📍 ' + t.wasThere : t.joinedOnly}</small></span></div>)}
      </div>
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

export function Menu({ t, lang, me, ev, live }) {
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

export function Music({ t, me, ev, live }) {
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

export function Polls({ t, lang, me, live }) {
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

export function Chat({ t, me, ev, live }) {
  const [txt, setTxt] = useState('')
  const msgs = useMemo(() => live.messages.filter((m) => m.kind !== 'organizer').slice(-40), [live.messages])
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
            <Face id={m.device_id} size={28} />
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

export function Stream({ ev }) {
  if (!ev.stream_url) return null
  return (
    <div className="stream">
      <iframe src={ev.stream_url + '?autoplay=1&mute=1'} title="live" allow="autoplay; encrypted-media" allowFullScreen />
      <span className="live-tag">● LIVE</span>
    </div>
  )
}

export function Alerts({ t, me, ev }) {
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
