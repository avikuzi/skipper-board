import { useCallback, useEffect, useState } from 'react'
import { fetchWeather } from './weather.js'

const REFRESH_MS = 30 * 60 * 1000
const CACHE_KEY = 'skipper-board.forecast'
// A cached forecast older than this is not shown at all.
const CACHE_MAX_AGE_MS = 12 * 60 * 60 * 1000

// The last good forecast is kept on the device, so the screen has numbers
// at once on open and when the signal drops at sea. Its age is always shown.
function readCache(marinaId) {
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_KEY))
    if (!raw || raw.marinaId !== marinaId) return null
    const fetchedAt = new Date(raw.data.fetchedAt)
    if (Date.now() - fetchedAt > CACHE_MAX_AGE_MS) return null
    return { ...raw.data, fetchedAt }
  } catch {
    return null
  }
}

function writeCache(marinaId, data) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ marinaId, data }))
  } catch {
    /* storage unavailable */
  }
}

export function useWeather(marina) {
  const [state, setState] = useState(() => ({ status: 'loading', data: readCache(marina.id), error: null }))

  const load = useCallback(() => {
    let cancelled = false
    setState((s) => ({ status: 'loading', data: s.data ?? readCache(marina.id), error: null }))
    fetchWeather(marina)
      .then((data) => {
        if (cancelled) return
        writeCache(marina.id, data)
        setState({ status: 'ready', data, error: null })
      })
      .catch((error) => !cancelled && setState((s) => ({ status: 'error', data: s.data, error })))
    return () => {
      cancelled = true
    }
  }, [marina])

  useEffect(() => {
    // A new marina must not show the previous marina's numbers.
    setState({ status: 'loading', data: readCache(marina.id), error: null })
    const cancel = load()
    const t = setInterval(load, REFRESH_MS)
    return () => {
      cancel()
      clearInterval(t)
    }
  }, [load, marina.id])

  return { ...state, reload: load }
}
