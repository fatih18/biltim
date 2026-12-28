'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useGenericApiActions } from '@/app/_hooks/UseNucleusApi'
import { counts, type Json, list } from '../_utils/json'
import type { Reading } from '../_utils/reading'
import { alertsOf, logsOf } from '../_utils/records'
import { readRound, UNSENT } from '../_utils/round'

export const REFRESH_MS = 30_000
const LOG_ROWS = 60

/*
 * The log filter is applied by the SERVER, not here. The buffer holds 2000
 * lines and a screenful is 120, so filtering the fetched slice made the level
 * badges lie. The parameter is `levels`, plural: the singular is silently
 * ignored.
 */
export type LogQuery = { level: string; term: string }

type State = {
  readiness: Reading
  snapshot: Reading
  alerts: Reading
  logs: Reading
  history: Reading
  /** Round trip of the readiness probe alone. */
  latencyMs: number | null
  readAt: number
}

/** A part that answered 200 carries its payload, sometimes under `data`. */
const payload = (reading: Reading): Json => {
  if (reading.problem) return null
  const inner = reading.body && typeof reading.body === 'object' && !Array.isArray(reading.body) ? reading.body.data : null
  return inner ?? reading.body
}

export function useSystemStatus(logQuery: LogQuery) {
  const actions = useGenericApiActions()
  const [state, setState] = useState<State | null>(null)
  const [isLoading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)
  const busy = useRef(false)
  const again = useRef(false)
  const refresh = () => setTick((t) => t + 1)

  const load = useEffectEvent(() => {
    // Never two rounds at once: a click or a filter meanwhile gets one more after.
    if (busy.current) {
      again.current = true
      return
    }
    busy.current = true
    setLoading(true)
    readRound([
      (h) => actions.GET_HEALTH_READY?.start({ payload: {}, ...h }),
      (h) => actions.GET_MONITORING_SNAPSHOT?.start({ payload: {}, ...h }),
      (h) => actions.GET_MONITORING_ALERTS?.start({ payload: {}, ...h }),
      (h) =>
        actions.GET_SERVER_LOGS?.start({
          payload: {
            limit: 120,
            ...(logQuery.level ? { levels: logQuery.level } : {}),
            ...(logQuery.term ? { search: logQuery.term } : {}),
          },
          ...h,
        }),
      (h) => actions.GET_MONITORING_HISTORY?.start({ payload: { minutes: 60 }, ...h }),
    ]).then(({ readings, latencyMs, settled }) => {
      const [ready = UNSENT, snapshot = UNSENT, alerts = UNSENT, logs = UNSENT, history = UNSENT] = readings
      setState({ readiness: ready, snapshot, alerts, logs, history, latencyMs, readAt: Date.now() })
      // Busy until a request given up on has ended: the next round would only queue behind it.
      settled.then(() => {
        busy.current = false
        setLoading(false)
        if (again.current) {
          again.current = false
          refresh()
        }
      })
    })
  })

  useEffect(() => {
    load()
  }, [tick, logQuery.level, logQuery.term])

  // A hidden tab reads nothing; coming back reads at once.
  useEffect(() => {
    // A round still running is skipped, not queued: a slow server is not read back to back.
    const whenVisible = () => {
      if (document.visibilityState === 'visible' && !busy.current) setTick((t) => t + 1)
    }
    const timer = setInterval(whenVisible, REFRESH_MS)
    document.addEventListener('visibilitychange', whenVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', whenVisible)
    }
  }, [])

  const snapshot = state ? payload(state.snapshot) : null
  const logBody = state ? payload(state.logs) : null
  return {
    state,
    isLoading,
    refresh,
    snapshot,
    history: state ? list(payload(state.history), 'snapshots') : [],
    alerts: state ? alertsOf(payload(state.alerts)) : [],
    logs: logsOf(logBody, LOG_ROWS),
    levelCounts: counts(logBody, 'levelCounts'),
  }
}
