import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, getDevice, localSafe, saveSafe } from './lib/supabase'
import { STR, LANGS, detectLang, L } from './lib/i18n'
import { distM, fmtDist, phaseOf } from './lib/time'
import { useEventLive } from './hooks/useEventLive'
import { EventList, Synopsis, Warp, Widget, Logo } from './screens'
import { Hub } from './Hub'
import { Simulator, simulateCrowd } from './Simulator'
import { Venue } from './Venue'

const AVATARS = ['😎', '🦄', '🌈', '🐙', '🌵', '🍉', '🎸', '🪩', '🐝', '🌊']
const PLACE_M = { home: 4200, way: 850, there: 25 }

export default function App() {
  const [lang, setLang] = useState(() => localSafe('ml_lang') || detectLang())
  const t = STR[lang]
  const [events, setEvents] = useState([])
  const [counts, setCounts] = useState({})
  const [view, setView] = useState('list')
  const [ev, setEv] = useState(null)
  const [tab, setTab] = useState('pre')
  const [sim, setSim] = useState({ offset: 0, place: 'home' })
  const [simOpen, setSimOpen] = useState(false)
  const [tick, setTick] = useState(Date.now())
  const [gps, setGps] = useState(null)
  const [toast, setToast] = useState(null)
  const [me, setMe] = useState(() => ({
    device: getDevice(),
    name: localSafe('ml_name') || '',
    avatar: localSafe('ml_avatar') || AVATARS[Math.floor(Math.random() * AVATARS.length)],
  }))
  const [joined, setJoined] = useState({})
  const live = useEventLive(ev?.id)

  useEffect(() => { saveSafe('ml_lang', lang); document.documentElement.lang = lang }, [lang])
  useEffect(() => { const id = setInterval(() => setTick(Date.now()), 1000); return () => clearInterval(id) }, [])

  // Events + participant counts
  useEffect(() => {
    supabase.from('live_events').select('*').order('starts_at').then(({ data }) => setEvents(data || []))
    supabase.from('live_participants').select('event_id,device_id').then(({ data }) => {
      const c = {}, j = {}
      ;(data || []).forEach((p) => { c[p.event_id] = (c[p.event_id] || 0) + 1; if (p.device_id === getDevice()) j[p.event_id] = true })
      setCounts(c); setJoined((prev) => ({ ...prev, ...j }))
    })
  }, [view])

  // Real GPS only when the simulator asks for it
  useEffect(() => {
    if (sim.place !== 'gps' || !navigator.geolocation) return
    const id = navigator.geolocation.watchPosition((p) => setGps({ lat: p.coords.latitude, lng: p.coords.longitude }), () => setGps(null), { enableHighAccuracy: true })
    return () => navigator.geolocation.clearWatch(id)
  }, [sim.place])

  const now = tick + sim.offset
  const distMeters = !ev ? null : sim.place === 'gps' ? (gps ? distM(gps, ev) : null) : PLACE_M[sim.place]
  const phase = ev ? phaseOf(ev, now) : null
  // On-site features unlock inside the geofence from 1h before start until the end
  const onSite = ev && distMeters != null && distMeters <= ev.geofence_m && phase !== 'post' && new Date(ev.starts_at).getTime() - now <= 3600000
  const isJoined = ev && joined[ev.id]

  const notify = useCallback((msg) => { setToast({ msg, k: Date.now() }); setTimeout(() => setToast(null), 4000) }, [])

  // Arrival detection -> presence update + auto-open "During"
  const wasOnSite = useRef(false)
  useEffect(() => {
    if (!ev || !isJoined) return
    if (onSite && !wasOnSite.current) {
      wasOnSite.current = true
      supabase.from('live_participants').update({ status: 'arrived', arrived_at: new Date().toISOString() }).eq('event_id', ev.id).eq('device_id', me.device).then(() => {})
      notify('✨ ' + t.arrived)
      if (navigator.vibrate) navigator.vibrate([80, 40, 80])
      if (view === 'hub') setTab('during')
    }
    if (!onSite && wasOnSite.current) wasOnSite.current = false
  }, [onSite, ev, isJoined, me.device, notify, t.arrived, view])

  // "About to start" alert
  const lastPhase = useRef(null)
  useEffect(() => {
    if (!isJoined || !phase) return
    if (lastPhase.current && lastPhase.current !== phase) {
      if (phase === 'soon') notify('⏰ ' + t.startingSoon)
      if (phase === 'live') notify('🔴 ' + t.live + ' — ' + L(ev.title, lang))
    }
    lastPhase.current = phase
  }, [phase, isJoined, notify, t, ev, lang])

  // Phone shows the shout-out briefly; the venue screen speaks it out loud
  useEffect(() => {
    if (!live.lastAlert || view === 'venue') return
    const id = setTimeout(live.clearAlert, 4000)
    return () => clearTimeout(id)
  }, [live.lastAlert]) // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (e) => { setEv(e); setView('synopsis'); setTab('pre'); wasOnSite.current = false; lastPhase.current = null }

  const join = async (name) => {
    if (isJoined) { setView('hub'); return }
    const m = { ...me, name }
    setMe(m); saveSafe('ml_name', name); saveSafe('ml_avatar', m.avatar)
    setView('warp')
    await supabase.from('live_participants').upsert({ event_id: ev.id, device_id: m.device, display_name: name, avatar: m.avatar }, { onConflict: 'event_id,device_id' })
    setJoined((j) => ({ ...j, [ev.id]: true }))
  }

  const leave = async () => {
    await supabase.from('live_participants').delete().eq('event_id', ev.id).eq('device_id', me.device)
    setJoined((j) => ({ ...j, [ev.id]: false }))
    setSim({ offset: 0, place: 'home' }); setTab('pre'); setView('list')
  }

  // Wipes this device: leaves every event, clears saved settings and starts over
  const resetAll = async () => {
    await supabase.from('live_participants').delete().eq('device_id', me.device)
    try { ['ml_device', 'ml_name', 'ml_avatar', 'ml_lang'].forEach((k) => localStorage.removeItem(k)) } catch { /* ignore */ }
    location.reload()
  }

  const resetBtn = <button className="reset-all" onClick={resetAll}>↺ {t.resetAll}</button>

  if (view === 'venue' && ev) {
    return (<>{resetBtn}<Venue ev={ev} t={t} lang={lang} now={now} live={live} onBack={() => setView('hub')} /></>)
  }

  return (
    <div className="stage">
      {resetBtn}
      <div className="side-intro">
        <Logo />
        <h1>{t.tagline}</h1>
        <p className="muted">{t.simHint}</p>
        <div className="langs">
          {LANGS.map((l) => <button key={l} className={l === lang ? 'on' : ''} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}
        </div>
        <p className="muted small">Built with Supabase · Postgres · Realtime · RLS</p>
      </div>

      <div className="phone">
        <div className="notch" />
        <div className="langs in-phone">
          {LANGS.map((l) => <button key={l} className={l === lang ? 'on' : ''} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}
        </div>
        {ev && isJoined && view !== 'warp' && !(view === 'hub' && tab === 'during' && onSite) && (
          <Widget ev={ev} t={t} lang={lang} now={now} dist={distMeters != null ? fmtDist(distMeters) : null} arrived={onSite}
            onOpen={() => { setView('hub'); if (onSite) setTab('during') }} />
        )}
        {view === 'list' && <EventList events={events} t={t} lang={lang} counts={counts} onPick={pick} />}
        {view === 'synopsis' && ev && <Synopsis ev={ev} t={t} lang={lang} people={live.participants} joined={isJoined} onBack={() => setView('list')} onJoin={join} />}
        {view === 'warp' && ev && <Warp ev={ev} t={t} lang={lang} onDone={() => setView('hub')} />}
        {view === 'hub' && ev && (
          <Hub ev={ev} t={t} lang={lang} now={now} me={me} live={live} tab={tab} setTab={setTab}
            dist={distMeters != null ? fmtDist(distMeters) : null} arrived={onSite} onBack={() => setView('list')} onLeave={leave}
            gameProps={{ onCrowd: () => simulateCrowd(ev, live), onVenue: () => setView('venue'), onLeavePlace: () => { setSim((s) => ({ ...s, place: 'way' })); setTab('pre') } }} />
        )}
        {toast && <div key={toast.k} className="toast">{toast.msg}</div>}
        {live.lastAlert && (
          <div className="alert-overlay" onClick={live.clearAlert}>
            <span>📣</span>
            <p>{live.lastAlert.body}</p>
            <small>— {live.lastAlert.display_name}</small>
          </div>
        )}
      </div>

      <Simulator t={t} ev={view === 'list' ? null : ev} sim={sim} setSim={setSim} phase={phase}
        open={simOpen} setOpen={setSimOpen} onCrowd={() => ev && simulateCrowd(ev, live)}
        onVenue={() => { setSimOpen(false); setView('venue') }} />
    </div>
  )
}
