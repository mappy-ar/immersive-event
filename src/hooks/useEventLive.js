import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'

// Loads everything for one event and keeps it in sync with Supabase Realtime.
export function useEventLive(eventId) {
  const [d, setD] = useState({ participants: [], menu: [], orders: [], songs: [], polls: [], votes: [], messages: [] })
  const [lastAlert, setLastAlert] = useState(null)

  const load = useCallback(async () => {
    if (!eventId) return
    const q = (t, extra = (x) => x) => extra(supabase.from(t).select('*').eq('event_id', eventId))
    const [p, m, o, s, pl, msg] = await Promise.all([
      q('live_participants', (x) => x.order('joined_at')),
      q('live_menu_items', (x) => x.order('sort')),
      q('live_orders', (x) => x.order('created_at', { ascending: false }).limit(50)),
      q('live_songs', (x) => x.order('votes', { ascending: false })),
      q('live_polls', (x) => x.order('created_at')),
      q('live_messages', (x) => x.order('created_at', { ascending: false }).limit(60)),
    ])
    const pollIds = (pl.data || []).map((x) => x.id)
    const v = pollIds.length ? await supabase.from('live_poll_votes').select('*').in('poll_id', pollIds) : { data: [] }
    setD({
      participants: p.data || [], menu: m.data || [], orders: o.data || [], songs: s.data || [],
      polls: pl.data || [], votes: v.data || [], messages: (msg.data || []).reverse(),
    })
  }, [eventId])

  useEffect(() => {
    if (!eventId) return
    load()
    const f = `event_id=eq.${eventId}`
    const ch = supabase
      .channel('event-' + eventId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_participants', filter: f }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_orders', filter: f }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_songs', filter: f }, load)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'live_poll_votes' }, load)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'live_messages', filter: f }, (payload) => {
        if (payload.new?.kind === 'alert') setLastAlert({ ...payload.new, _t: Date.now() })
        load()
      })
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [eventId, load])

  return { ...d, reload: load, lastAlert, clearAlert: () => setLastAlert(null) }
}
