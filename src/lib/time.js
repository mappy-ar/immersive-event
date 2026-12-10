// Phase of an event at a given (possibly simulated) instant
export function phaseOf(ev, now) {
  const s = new Date(ev.starts_at).getTime()
  const e = new Date(ev.ends_at).getTime()
  if (now >= e) return 'post'
  if (now >= s) return 'live'
  if (s - now <= 15 * 60 * 1000) return 'soon'
  return 'pre'
}

export function splitMs(ms) {
  const t = Math.max(0, Math.floor(ms / 1000))
  return { d: Math.floor(t / 86400), h: Math.floor((t % 86400) / 3600), m: Math.floor((t % 3600) / 60), s: t % 60 }
}

export function fmtDate(iso, lang) {
  const loc = { es: 'es-AR', en: 'en-US', pt: 'pt-BR' }[lang]
  return new Date(iso).toLocaleString(loc, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
}

// Haversine distance in meters
export function distM(a, b) {
  const R = 6371000, toR = (x) => (x * Math.PI) / 180
  const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export const fmtDist = (m) => (m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m) + ' m')
export const money = (n) => '$' + Number(n).toLocaleString('es-AR')
