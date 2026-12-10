import { useEffect, useRef, useState } from 'react'
import { L } from './lib/i18n'
import { Menu, Music, Polls, Chat, Stream, Alerts } from './Hub'

// Venue zones in world coordinates (0..100). Each one is a feature you can walk to / tap.
const ZONES = [
  { id: 'music', x: 50, y: 14, r: 13, c: '#CA00FF', ic: '🎧' },
  { id: 'menu', x: 86, y: 52, r: 11, c: '#3ee08f', ic: '🍹' },
  { id: 'stream', x: 14, y: 50, r: 11, c: '#4cc9ff', ic: '📺' },
  { id: 'alerts', x: 28, y: 86, r: 9, c: '#ffb648', ic: '📣' },
  { id: 'polls', x: 72, y: 86, r: 9, c: '#ff5fa2', ic: '📊' },
]
const NPC = ['🧑', '👩', '🧔', '👱', '👧', '🧑‍🦱', '👩‍🦰', '🧑‍🦳', '👨', '🧕', '👩‍🦱', '🧑‍🎤']
const COLORS = ['#BD2FFF', '#4cc9ff', '#3ee08f', '#ffb648', '#ff5fa2', '#DA8DFF', '#7aa2ff']
const rnd = (a, b) => a + Math.random() * (b - a)

export function Game({ ev, t, lang, me, live, onExit }) {
  const cv = useRef(null)
  const wrap = useRef(null)
  const ag = useRef([]) // agents
  const view = useRef({ w: 360, h: 700, s: 3, cx: 180, cy: 260 })
  const [sheet, setSheet] = useState(null)
  const [reqOpen, setReqOpen] = useState(false)

  // Build / sync agents from participants (+ a few extras so the venue feels alive)
  useEffect(() => {
    const list = ag.current
    const want = [...live.participants]
    while (want.length < 18) want.push({ id: 'npc' + want.length, display_name: '', avatar: NPC[want.length % NPC.length], device_id: 'npc' })
    want.forEach((p, i) => {
      if (list.find((a) => a.id === p.id)) return
      const isMe = p.device_id === me.device
      list.push({
        id: p.id, name: isMe ? t.you : p.display_name, emoji: p.avatar, me: isMe,
        x: isMe ? 50 : rnd(20, 80), y: isMe ? 92 : rnd(25, 80), tx: rnd(20, 80), ty: rnd(25, 80),
        sp: rnd(6, 11), c: isMe ? '#ffffff' : COLORS[i % COLORS.length], ph: Math.random() * 6, wait: rnd(0, 3), bubble: null,
      })
    })
  }, [live.participants, me.device, t.you])

  // Realtime activity is acted out in the scene
  const lastMsg = useRef(null), lastOrder = useRef(null), lastSong = useRef(null)
  const findAgent = (name) => ag.current.find((a) => !a.me && a.name === name) || ag.current.find((a) => !a.me && !a.name)
  const goTo = (a, zid) => { const z = ZONES.find((q) => q.id === zid); if (a && z) { a.tx = z.x + rnd(-6, 6); a.ty = z.y + rnd(4, 9); a.wait = 4 } }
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

  // Render loop: isometric floor, glowing zones, walking characters
  useEffect(() => {
    const c = cv.current, ctx = c.getContext('2d')
    let raf, last = performance.now()
    const resize = () => {
      const r = wrap.current.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1)
      c.width = r.width * dpr; c.height = r.height * dpr; c.style.width = r.width + 'px'; c.style.height = r.height + 'px'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const s = Math.min(r.width / 112, r.height / 80)
      view.current = { w: r.width, h: r.height, s, cx: r.width / 2, cy: r.height / 2 - 50 * 0.62 * s + 10 }
    }
    resize()
    const ro = new ResizeObserver(resize); ro.observe(wrap.current)
    const P = (x, y) => { const v = view.current; return [v.cx + (x - y) * 0.866 * v.s * 0.62, v.cy + (x + y) * 0.5 * v.s * 0.62] }

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      const { w, h } = view.current
      ctx.clearRect(0, 0, w, h)
      // floor
      const corners = [P(0, 0), P(100, 0), P(100, 100), P(0, 100)]
      ctx.beginPath(); corners.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath()
      const g = ctx.createLinearGradient(0, corners[0][1], 0, corners[2][1]); g.addColorStop(0, '#1a0b2e'); g.addColorStop(1, '#0c0716')
      ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(189,47,255,.6)'; ctx.lineWidth = 1.5; ctx.stroke()
      ctx.strokeStyle = 'rgba(189,47,255,.12)'; ctx.lineWidth = 1
      for (let i = 10; i < 100; i += 10) {
        let [a, b] = P(i, 0), [c2, d] = P(i, 100); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c2, d); ctx.stroke()
        ;[a, b] = P(0, i); [c2, d] = P(100, i); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c2, d); ctx.stroke()
      }
      // river edge (top) with moving shimmer
      for (let i = 0; i < 100; i += 4) {
        const [x, y] = P(i, -3 + Math.sin(now / 600 + i / 6) * 0.8)
        ctx.fillStyle = `rgba(76,201,255,${0.25 + 0.2 * Math.sin(now / 400 + i)})`; ctx.fillRect(x - 6, y - 1, 12, 2)
      }
      // zones
      ZONES.forEach((z) => {
        const [x, y] = P(z.x, z.y), v = view.current, rx = z.r * v.s * 0.62 * 0.9, pulse = 1 + Math.sin(now / 500 + z.x) * 0.06
        ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.55)
        ctx.beginPath(); ctx.arc(0, 0, rx * pulse, 0, Math.PI * 2)
        ctx.fillStyle = z.c + '22'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = z.c; ctx.shadowColor = z.c; ctx.shadowBlur = 18; ctx.stroke()
        ctx.restore()
        if (z.id === 'music') { // DJ booth + light beams
          for (let k = 0; k < 4; k++) {
            const ang = Math.sin(now / 700 + k * 1.7) * 0.7 + Math.PI / 2
            ctx.beginPath(); ctx.moveTo(x, y - 30); ctx.lineTo(x + Math.cos(ang) * 160 - 20, y - 30 + Math.sin(ang) * 160); ctx.lineTo(x + Math.cos(ang) * 160 + 20, y - 30 + Math.sin(ang) * 160); ctx.closePath()
            ctx.fillStyle = ['rgba(202,0,255,.08)', 'rgba(76,201,255,.07)', 'rgba(255,95,162,.07)', 'rgba(218,141,255,.08)'][k]; ctx.fill()
          }
        }
        ctx.font = '26px system-ui'; ctx.textAlign = 'center'; ctx.fillText(z.ic, x, y - 6 + Math.sin(now / 400 + z.y) * 2)
        ctx.font = '700 10px Inter, sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText(t.zones[z.id].toUpperCase(), x, y + 16)
      })
      // agents: move, then draw back-to-front
      const A = ag.current
      A.forEach((a) => {
        const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy)
        if (d > 0.6) { a.x += (dx / d) * a.sp * dt; a.y += (dy / d) * a.sp * dt; a.moving = true }
        else { a.moving = false; a.wait -= dt; if (a.wait <= 0 && !a.me) { const z = Math.random() < 0.55 ? ZONES[Math.floor(Math.random() * ZONES.length)] : null; a.tx = z ? z.x + rnd(-8, 8) : rnd(18, 82); a.ty = z ? z.y + rnd(4, 10) : rnd(25, 85); a.wait = rnd(2, 6) } }
      })
      ;[...A].sort((p, q) => p.x + p.y - (q.x + q.y)).forEach((a) => {
        const [x, y] = P(a.x, a.y), bob = a.moving ? Math.abs(Math.sin(now / 110 + a.ph)) * 4 : Math.sin(now / 600 + a.ph) * 1.2
        ctx.beginPath(); ctx.ellipse(x, y, 9, 4, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill()
        if (a.me) { ctx.beginPath(); ctx.ellipse(x, y, 15 + Math.sin(now / 250) * 2, 7, 0, 0, Math.PI * 2); ctx.strokeStyle = '#CA00FF'; ctx.lineWidth = 2; ctx.shadowColor = '#CA00FF'; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0 }
        // body
        ctx.fillStyle = a.c; ctx.beginPath(); ctx.roundRect(x - 6, y - 18 - bob, 12, 14, 5); ctx.fill()
        // head
        ctx.font = (a.me ? '19px' : '16px') + ' system-ui'; ctx.textAlign = 'center'; ctx.fillText(a.emoji, x, y - 20 - bob)
        if (a.name) { ctx.font = (a.me ? '700 ' : '600 ') + '9.5px Inter, sans-serif'; ctx.fillStyle = a.me ? '#FAECFF' : 'rgba(255,255,255,.75)'; ctx.fillText(a.name, x, y + 12) }
        if (a.bubble && a.bubble.until > now) {
          const txt = a.bubble.text.length > 26 ? a.bubble.text.slice(0, 25) + '…' : a.bubble.text
          ctx.font = '600 11px Inter, sans-serif'; const bw = ctx.measureText(txt).width + 16
          ctx.fillStyle = 'rgba(250,236,255,.95)'; ctx.beginPath(); ctx.roundRect(x - bw / 2, y - 62 - bob, bw, 22, 10); ctx.fill()
          ctx.beginPath(); ctx.moveTo(x - 5, y - 40 - bob); ctx.lineTo(x + 5, y - 40 - bob); ctx.lineTo(x, y - 34 - bob); ctx.fill()
          ctx.fillStyle = '#1a0b2e'; ctx.fillText(txt, x, y - 47 - bob)
        }
      })
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [t])

  // Tap: a zone opens its feature, the floor moves your character there
  const onTap = (e) => {
    const r = cv.current.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top
    const v = view.current, k = v.s * 0.62
    const P = (x, y) => [v.cx + (x - y) * 0.866 * k, v.cy + (x + y) * 0.5 * k]
    const hit = ZONES.find((z) => { const [x, y] = P(z.x, z.y); return Math.hypot(mx - x, (my - y) * 1.6) < z.r * k * 1.1 + 14 })
    // inverse iso projection
    const a = (mx - v.cx) / (0.866 * k), b = (my - v.cy) / (0.5 * k)
    const wx = Math.max(3, Math.min(97, (a + b) / 2)), wy = Math.max(3, Math.min(97, (b - a) / 2))
    const mine = ag.current.find((q) => q.me)
    if (mine) { mine.tx = hit ? hit.x : wx; mine.ty = hit ? hit.y + 8 : wy }
    if (hit) setTimeout(() => setSheet(hit.id), 350)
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
      <div className="g-hud">
        <button className="g-x" onClick={onExit} aria-label={t.back}>←</button>
        <div className="g-hud-t"><b>{L(ev.title, lang)}</b><small>📍 {here} {t.atVenue} · {t.tapHint}</small></div>
      </div>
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
