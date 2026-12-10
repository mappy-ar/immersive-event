import { createClient } from '@supabase/supabase-js'

// Publishable key: safe for the browser, access is governed by RLS policies.
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY

export const supabase = createClient(url, key, {
  realtime: { params: { eventsPerSecond: 10 } },
})

// Anonymous per-device identity for the demo (no login wall for judges).
export function getDevice() {
  let id = localSafe('ml_device')
  if (!id) {
    id = 'dev-' + crypto.randomUUID()
    saveSafe('ml_device', id)
  }
  return id
}

export function localSafe(k) {
  try { return localStorage.getItem(k) } catch { return null }
}
export function saveSafe(k, v) {
  try { localStorage.setItem(k, v) } catch { /* private mode */ }
}
