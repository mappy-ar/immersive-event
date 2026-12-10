import { useEffect, useRef, useState } from 'react'
import { L } from './lib/i18n'
import { Menu, Music, Polls, Chat, Stream, Alerts } from './Hub'

// Top-down venue plan (world 0..100 x 0..100). Each zone is a feature you can walk to / tap.
const ZONES = [
  { id: 'music', x: 50, y: 22, w: 34, h: 13, c: '#CA00FF', ic: '🎧' },
  { id: 'menu', x: 89, y: 56, w: 10, h: 38, c: '#3ee08f', ic: '🍹' },
  { id: 'stream', x: 6, y: 50, w: 5, h: 26, c: '#4cc9ff', ic: '📺' },
  { id: 'alerts', x: 14, y: 88, w: 12, h: 10, c: '#ffb648', ic: '📣' },
  { id: 'polls', x: 74, y: 89, w: 11, h: 9, c: '#ff5fa2', ic: '📊' },
]
const SHIRTS = ['#BD2FFF', '#4cc9ff', '#3ee08f', '#ffb648', '#ff5fa2', '#f4f1ea', '#7aa2ff', '#ff7a45', '#2dd4bf']
const SKIN = ['#f1c7a3', '#d9a27c', '#b97a56', '#8d5a3b', '#f5d5b8']
const HAIR = ['#2b1d14', '#5a3a22', '#e0b45c', '#111', '#8a3b1f', '#c9c9c9']
const rnd = (a, b) => a + Math.random() * (b - a)
// A free spot in front of a zone where a character can stand
const spotNear = (z) => ({
  music: [rnd(36, 64), rnd(31, 45)], menu: [rnd(76, 79), rnd(40, 72)], stream: [rnd(12, 24), rnd(40, 62)],
  alerts: [rnd(20, 26), rnd(80, 90)], polls: [rnd(64, 68), rnd(80, 90)],
}[z.id])
const pickOf = (arr, i) => arr[i % arr.length]

export function Game({ ev, t, lang, me, live, onExit, onCrowd, onVenue, onLeavePlace }) {
  const cv = useRef(null)
  const wrap = useRef(null)
  const ag = useRef([]) // agents
  const view = useRef({ w: 360, h: 700, s: 3, cx: 180, cy: 260 })
  const [sheet, setSheet] = useState(null)
  const [reqOpen, setReqOpen] = useState(false)
  const [panel, setPanel] = useState(null) // 'help' | 'settings'
  const [names, setNames] = useState(true)
  const showNames = useRef(true)
  showNames.current = names

  // Build / sync agents from participants (+ a few extras so the venue feels alive)
  useEffect(() => {
    const list = ag.current
    const want = [...live.participants]
    while (want.length < 22) want.push({ id: 'npc' + want.length, display_name: '', device_id: 'npc' })
    want.forEach((p, i) => {
      if (list.find((a) => a.id === p.id)) return
      const isMe = p.device_id === me.device
      const n = list.length
      list.push({
        id: p.id, name: isMe ? t.you : p.display_name, me: isMe,
        x: isMe ? 50 : rnd(20, 78), y: isMe ? 94 : rnd(38, 80), tx: rnd(20, 78), ty: rnd(38, 80), dir: 0,
        sp: rnd(7, 12), shirt: isMe ? '#CA00FF' : pickOf(SHIRTS, n * 3 + 1), skin: pickOf(SKIN, n * 7 + 2), hair: pickOf(HAIR, n * 5 + 3),
        ph: Math.random() * 6, wait: rnd(0, 3), bubble: null,
      })
    })
  }, [live.participants, me.device, t.you])

  // Realtime activity is acted out in the scene
  const lastMsg = useRef(null), lastOrder = useRef(null), lastSong = useRef(null)
  const findAgent = (name) => ag.current.find((a) => !a.me && a.name === name) || ag.current.find((a) => !a.me && !a.name)
  const goTo = (a, zid) => { const z = ZONES.find((q) => q.id === zid); if (a && z) { const [tx, ty] = spotNear(z); a.tx = tx; a.ty = ty; a.wait = 4 } }
  useEffect(() => {
    const m = live.messages.filter((x) => x.kind === 'chat' || x.kind === 'alert').at(-1)
    if (!m || m.id === lastMsg.current) return
    const first = lastMsg.current === null
    lastMsg.current = m.id
    if (first) return
    const a = m.device_id === me.device ? ag.current.find((x) => x.me) : findAgent(m.display_name)
    if (a) { a.bubble = { text: (m.kind === 'alert' ? '📣 ' : '') + m.body, until: performance.now() + 4500 }; if (m.kind === 'alert') goTo(a, 'alerts') }
  }, [live.messages, me.device])
  useEffect(() => {
    const o = live.orders[0]
    if (!o || o.id === lastOrder.current) return
    const first = lastOrder.current === null
    lastOrder.current = o.id
    if (first) return
    const a = o.device_id === me.device ? ag.current.find((x) => x.me) : findAgent(o.display_name)
    if (a) { goTo(a, 'menu'); a.bubble = { text: o.items.map((x) => x.emoji).join(''), until: performance.now() + 4000 } }
  }, [live.orders, me.device])
  useEffect(() => {
    const s = [...live.songs].sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0]
    if (!s || s.id === lastSong.current) return
    const first = lastSong.current === null
    lastSong.current = s.id
    if (first) return
    const a = s.device_id === me.device ? ag.current.find((x) => x.me) : findAgent(s.display_name)
    if (a) { goTo(a, 'music'); a.bubble = { text: '🎵 ' + s.title, until: performance.now() + 4000 } }
  }, [live.songs, me.device])

  // Render loop: hand-drawn style top-down terrace by the river
  useEffect(() => {
    const c = cv.current, ctx = c.getContext('2d')
    let raf, last = performance.now()
    const resize = () => {
      const r = wrap.current.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1)
      c.width = r.width * dpr; c.height = r.height * dpr; c.style.width = r.width + 'px'; c.style.height = r.height + 'px'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      view.current = { w: r.width, h: r.height, kx: r.width / 100, ky: r.height / 100 }
    }
    resize()
    const ro = new ResizeObserver(resize); ro.observe(wrap.current)
    const X = (x) => x * view.current.kx, Y = (y) => y * view.current.ky
    const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(X(x), Y(y), X(w), Y(h), r) }

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      const { w, h } = view.current, beat = (Math.sin(now / 230) + 1) / 2
      // river
      const rg = ctx.createLinearGradient(0, 0, 0, Y(12)); rg.addColorStop(0, '#0b2140'); rg.addColorStop(1, '#123a5c')
      ctx.fillStyle = rg; ctx.fillRect(0, 0, w, Y(12))
      ctx.strokeStyle = 'rgba(160,220,255,.35)'; ctx.lineWidth = 1.2
      for (let row = 0; row < 3; row++) {
        ctx.beginPath()
        for (let x = 0; x <= w; x += 6) { const y = Y(2.5 + row * 3.4) + Math.sin(x / 18 + now / 520 + row * 2) * 2; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y) }
        ctx.stroke()
      }
      // deck planks
      ctx.fillStyle = '#1b1322'; ctx.fillRect(0, Y(12), w, h - Y(12))
      for (let y = 12, i = 0; y < 100; y += 3.2, i++) {
        ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.018)' : 'rgba(0,0,0,.18)'; ctx.fillRect(0, Y(y), w, Y(3.2))
        ctx.fillStyle = 'rgba(0,0,0,.35)'; for (let x = (i * 23) % 40; x < 100; x += 40) ctx.fillRect(X(x), Y(y), 1, Y(3.2))
      }
      // railing
      ctx.strokeStyle = '#6b5a7a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, Y(12)); ctx.lineTo(w, Y(12)); ctx.stroke()
      ctx.fillStyle = '#8b789c'; for (let x = 2; x < 100; x += 8) { ctx.beginPath(); ctx.arc(X(x), Y(12), 2, 0, 7); ctx.fill() }
      // dance floor tiles that pulse with the beat
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
        const on = (Math.floor(now / 470) + i * 3 + j * 5) % 4 === 0
        ctx.fillStyle = on ? ['rgba(202,0,255,.35)', 'rgba(76,201,255,.3)', 'rgba(255,95,162,.3)'][(i + j) % 3] : 'rgba(255,255,255,.035)'
        rr(32 + i * 6, 31 + j * 5.2, 5.4, 4.7, 3); ctx.fill()
      }
      // stage + DJ booth + speakers
      ctx.fillStyle = '#2a1640'; rr(31, 14.5, 38, 14, 10); ctx.fill(); ctx.strokeStyle = 'rgba(202,0,255,.8)'; ctx.lineWidth = 1.5; ctx.stroke()
      ctx.fillStyle = '#0d0912'; rr(42, 17, 16, 5, 4); ctx.fill()
      ctx.fillStyle = '#3a2856'; ctx.beginPath(); ctx.arc(X(46), Y(19.5), Y(1.6), 0, 7); ctx.arc(X(54), Y(19.5), Y(1.6), 0, 7); ctx.fill()
      ;[34, 62].forEach((sx) => {
        ctx.fillStyle = '#0d0912'; rr(sx, 18, 4.5, 8, 3); ctx.fill()
        ctx.strokeStyle = `rgba(218,141,255,${0.4 + beat * 0.5})`; ctx.lineWidth = 1.5
        ctx.beginPath(); ctx.arc(X(sx + 2.25), Y(22), 3 + beat * 4, 0, 7); ctx.stroke()
      })
      // bar counter with stools and bottles
      ctx.fillStyle = '#3b2418'; rr(85, 37, 9, 38, 8); ctx.fill(); ctx.fillStyle = '#5a3824'; rr(85, 37, 3, 38, 6); ctx.fill()
      for (let y = 40; y < 74; y += 4) { ctx.fillStyle = ['#3ee08f', '#ffb648', '#4cc9ff', '#ff5fa2'][(y / 4) % 4 | 0]; ctx.beginPath(); ctx.arc(X(91.5), Y(y), 2.2, 0, 7); ctx.fill() }
      ctx.fillStyle = '#2c2238'; for (let y = 41; y < 74; y += 6.5) { ctx.beginPath(); ctx.arc(X(81), Y(y), Y(1.5), 0, 7); ctx.fill() }
      // big screen on the left wall + light cone
      const cone = ctx.createLinearGradient(X(7), 0, X(26), 0); cone.addColorStop(0, `rgba(76,201,255,${0.16 + Math.random() * 0.03})`); cone.addColorStop(1, 'rgba(76,201,255,0)')
      ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(X(7), Y(37)); ctx.lineTo(X(26), Y(30)); ctx.lineTo(X(26), Y(70)); ctx.lineTo(X(7), Y(63)); ctx.fill()
      ctx.fillStyle = '#4cc9ff'; rr(4, 37, 3, 26, 3); ctx.fill()
      // shout-out speaker tower
      ctx.fillStyle = '#2b2033'; rr(9, 84, 10, 9, 6); ctx.fill()
      ctx.strokeStyle = `rgba(255,182,72,${0.3 + beat * 0.5})`; ctx.lineWidth = 1.5
      for (let k = 1; k <= 2; k++) { ctx.beginPath(); ctx.arc(X(14), Y(88.5), 8 + k * 6 + beat * 3, -1.2, 0.2); ctx.stroke() }
      // poll kiosk with live mini bars
      ctx.fillStyle = '#2b2033'; rr(69, 85, 11, 8, 5); ctx.fill()
      ;[0, 1, 2].forEach((k) => { ctx.fillStyle = '#ff5fa2'; const bh = 2 + ((Math.sin(now / 700 + k * 2) + 1) / 2) * 4; ctx.fillRect(X(71.5 + k * 3), Y(91.5) - Y(bh), X(1.8), Y(bh)) })
      // plants in the corners
      ;[[3, 16], [97, 16], [3, 97], [97, 97], [26, 96]].forEach(([px, py], k) => {
        ctx.fillStyle = '#1f4d32'; ctx.beginPath(); ctx.arc(X(px), Y(py), 11, 0, 7); ctx.fill()
        ctx.fillStyle = '#2f7a4a'; for (let l = 0; l < 6; l++) { const an = l + k; ctx.beginPath(); ctx.ellipse(X(px) + Math.cos(an) * 6, Y(py) + Math.sin(an) * 6, 6, 3, an, 0, 7); ctx.fill() }
      })
      // entrance mat
      ctx.fillStyle = 'rgba(189,47,255,.25)'; rr(44, 96.5, 12, 3.5, 4); ctx.fill()

      // agents
      const A = ag.current
      A.forEach((a) => {
        const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy)
        if (d > 0.6) { a.x += (dx / d) * a.sp * dt; a.y += (dy / d) * a.sp * dt; a.moving = true; a.dir = Math.atan2(dy * view.current.ky, dx * view.current.kx) }
        else {
          a.moving = false; a.wait -= dt
          if (a.wait <= 0 && !a.me) {
            const z = Math.random() < 0.6 ? ZONES[Math.floor(Math.random() * ZONES.length)] : null
            const [tx, ty] = z ? spotNear(z) : [rnd(30, 70), rnd(31, 46)] // otherwise dance
            a.tx = tx; a.ty = ty; a.wait = rnd(2, 6)
          }
        }
      })
      ;[...A].sort((p, q) => p.y - q.y).forEach((a) => {
        const x = X(a.x), y = Y(a.y), sway = a.moving ? Math.sin(now / 90 + a.ph) : Math.sin(now / 300 + a.ph) * 0.4
        ctx.save(); ctx.translate(x, y); ctx.scale(1.3, 1.3)
        ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(1.5, 2.5, 9, 7, 0, 0, 7); ctx.fill()
        if (a.me) { ctx.strokeStyle = '#CA00FF'; ctx.lineWidth = 2; ctx.shadowColor = '#CA00FF'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(0, 0, 14 + Math.sin(now / 250) * 2, 0, 7); ctx.stroke(); ctx.shadowBlur = 0 }
        ctx.rotate(a.dir)
        if (a.moving) { ctx.fillStyle = '#15101c'; ctx.beginPath(); ctx.ellipse(3 + sway * 3, -3, 2.6, 1.8, 0, 0, 7); ctx.ellipse(3 - sway * 3, 3, 2.6, 1.8, 0, 0, 7); ctx.fill() }
        ctx.fillStyle = a.shirt; ctx.beginPath(); ctx.ellipse(0, 0, 5, 8.5, 0, 0, 7); ctx.fill()
        ctx.fillStyle = a.skin; ctx.beginPath(); ctx.arc(1, 0, 4.6, 0, 7); ctx.fill()
        ctx.fillStyle = a.hair; ctx.beginPath(); ctx.arc(0, 0, 4.8, Math.PI * 0.55, Math.PI * 1.45); ctx.fill()
        ctx.restore()
        if (a.name && (showNames.current || a.me)) {
          ctx.font = (a.me ? '800 ' : '600 ') + '9px Inter, sans-serif'; ctx.textAlign = 'center'
          const tw = ctx.measureText(a.name).width + 8
          ctx.fillStyle = a.me ? '#CA00FF' : 'rgba(8,6,13,.7)'; ctx.beginPath(); ctx.roundRect(x - tw / 2, y + 11, tw, 13, 6); ctx.fill()
          ctx.fillStyle = '#fff'; ctx.fillText(a.name, x, y + 20.5)
        }
        if (a.bubble && a.bubble.until > now) {
          const txt = a.bubble.text.length > 26 ? a.bubble.text.slice(0, 25) + '…' : a.bubble.text
          ctx.font = '600 11px Inter, sans-serif'; ctx.textAlign = 'center'; const bw = ctx.measureText(txt).width + 16
          ctx.fillStyle = '#FAECFF'; ctx.beginPath(); ctx.roundRect(x - bw / 2, y - 38, bw, 22, 10); ctx.fill()
          ctx.beginPath(); ctx.moveTo(x - 5, y - 16.5); ctx.lineTo(x + 5, y - 16.5); ctx.lineTo(x, y - 10); ctx.fill()
          ctx.fillStyle = '#1a0b2e'; ctx.fillText(txt, x, y - 23)
        }
      })
      // string lights over everything
      for (let s2 = 0; s2 < 2; s2++) {
        const y0 = 34 + s2 * 30
        ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1; ctx.beginPath()
        for (let x = 0; x <= 100; x += 2) { const y = y0 + Math.sin((x / 100) * Math.PI * 2) * 3; x ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)) }
        ctx.stroke()
        for (let x = 4; x < 100; x += 8) {
          const y = y0 + Math.sin((x / 100) * Math.PI * 2) * 3, glow = 0.55 + 0.45 * Math.sin(now / 600 + x)
          ctx.fillStyle = (x / 8) % 2 < 1 ? `rgba(255,210,122,${glow})` : `rgba(218,141,255,${glow})`
          ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(X(x), Y(y), 2.4, 0, 7); ctx.fill(); ctx.shadowBlur = 0
        }
      }
      // zone tags
      ZONES.forEach((z) => {
        const label = z.ic + ' ' + t.zones[z.id]
        ctx.font = '700 10px Inter, sans-serif'; ctx.textAlign = 'center'
        const tw = ctx.measureText(label).width + 14
        const lx = Math.min(w - tw / 2 - 4, Math.max(tw / 2 + 4, X(z.x))), ly = z.id === 'music' ? Y(z.y - 9) : z.id === 'menu' ? Y(z.y - z.h / 2 - 4) : Y(z.y) - (z.id === 'stream' ? 0 : 18)
        const lxx = z.id === 'stream' ? X(z.x) + tw / 2 + 4 : lx
        ctx.fillStyle = 'rgba(8,6,13,.78)'; ctx.strokeStyle = z.c; ctx.lineWidth = 1.2
        ctx.beginPath(); ctx.roundRect(lxx - tw / 2, ly - 10, tw, 19, 10); ctx.fill(); ctx.stroke()
        ctx.fillStyle = '#fff'; ctx.fillText(label, lxx, ly + 3.5)
      })
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [t])

  // Tap: a zone opens its feature, the floor moves your character there
  const onTap = (e) => {
    const r = cv.current.getBoundingClientRect(), v = view.current
    const wx = (e.clientX - r.left) / v.kx, wy = (e.clientY - r.top) / v.ky
    const hit = ZONES.find((z) => Math.abs(wx - z.x) < z.w / 2 + 5 && Math.abs(wy - z.y) < z.h / 2 + 5)
    const mine = ag.current.find((q) => q.me)
    if (mine) { const [tx, ty] = hit ? spotNear(hit) : [Math.max(4, Math.min(96, wx)), Math.max(15, Math.min(97, wy))]; mine.tx = tx; mine.ty = ty }
    if (hit) setTimeout(() => setSheet(hit.id), 400)
  }

  const here = live.participants.filter((p) => p.status === 'arrived').length
  const SHEETS = {
    stream: <><Stream ev={ev} /><Chat t={t} me={me} ev={ev} live={live} /></>,
    menu: <Menu t={t} lang={lang} me={me} ev={ev} live={live} />,
    music: <Music t={t} me={me} ev={ev} live={live} />,
    polls: <Polls t={t} lang={lang} me={me} live={live} />,
    alerts: <Alerts t={t} me={me} ev={ev} />,
  }
  const TITLE = { stream: '📺 ' + t.streamChat, menu: '🍹 ' + t.menu, music: '🎵 ' + t.music, polls: '📊 ' + t.polls, alerts: '📣 ' + t.alerts }

  return (
    <div className="game">
      <div className="g-hero" style={{ backgroundImage: `url(${ev.cover_url})` }}>
        <div className="g-hero-shade" />
        <div className="g-top">
          <button className="g-x" onClick={onExit} aria-label={t.back}>←</button>
          <span className="g-live">● {t.live}</span>
          <span className="grow" />
          <button className="g-x" onClick={() => setPanel(panel === 'help' ? null : 'help')} aria-label={t.help}>?</button>
          <button className="g-x" onClick={() => setPanel(panel === 'settings' ? null : 'settings')} aria-label={t.settings}>⚙</button>
        </div>
        <div className="g-hero-t">
          <span className="kicker">{ev.venue_name} · {ev.organizer_name}</span>
          <h2>{L(ev.title, lang)}</h2>
          <small>📍 {here} {t.atVenue} · {live.participants.length} {t.going} · {t.tapHint}</small>
        </div>
      </div>
      {panel === 'help' && (
        <div className="g-pop">
          <b>{t.help}</b>
          {ZONES.map((z) => <p key={z.id}><span style={{ color: z.c }}>{z.ic} {t.zones[z.id]}</span> — {t.zoneHelp[z.id]}</p>)}
          <p className="muted small">{t.walkHelp}</p>
        </div>
      )}
      {panel === 'settings' && (
        <div className="g-pop">
          <b>{t.settings}</b>
          <label className="row between"><span>{t.showNames}</span><input type="checkbox" checked={names} onChange={(e) => setNames(e.target.checked)} /></label>
          <button className="btn-ghost" onClick={() => { setPanel(null); onLeavePlace() }}>🚪 {t.leavePlace}</button>
        </div>
      )}
      <div className="g-world" ref={wrap}><canvas ref={cv} onClick={onTap} /></div>

      <div className="g-fabs">
        <button className="fab" onClick={() => setSheet('stream')}><span>📺</span><small>{t.stream}</small></button>
        <div className={`fab-group ${reqOpen ? 'open' : ''}`}>
          {reqOpen && (
            <div className="fab-sub">
              <button onClick={() => { setSheet('music'); setReqOpen(false) }}>🎵 <small>{t.music}</small></button>
              <button onClick={() => { setSheet('polls'); setReqOpen(false) }}>📊 <small>{t.polls}</small></button>
              <button onClick={() => { setSheet('alerts'); setReqOpen(false) }}>📣 <small>{t.alerts}</small></button>
            </div>
          )}
          <button className="fab" onClick={() => setReqOpen(!reqOpen)}><span>{reqOpen ? '✕' : '🙋'}</span><small>{t.requests}</small></button>
        </div>
        <button className="fab neon" onClick={() => setSheet('menu')}><span>🍹</span><small>{t.menu}</small></button>
      </div>

      <div className="g-simbar">
        <span>🧪 {t.sim}</span>
        <button onClick={onCrowd}>👥 {t.crowd}</button>
        <button onClick={onVenue}>📺 {t.venue}</button>
        <button onClick={onLeavePlace}>🚪 {t.leavePlace}</button>
      </div>

      {sheet && (
        <div className="g-sheet-bg" onClick={() => setSheet(null)}>
          <div className="g-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="g-grip" />
            <div className="row between"><b>{TITLE[sheet]}</b><button className="g-x sm" onClick={() => setSheet(null)}>✕</button></div>
            <div className="g-sheet-body">{SHEETS[sheet]}</div>
          </div>
        </div>
      )}
    </div>
  )
}
