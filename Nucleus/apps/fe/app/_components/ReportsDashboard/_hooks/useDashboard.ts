'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useGenericApiActions } from '@/app/_hooks/UseNucleusApi'
import { type DashboardData, type DashboardResponse, EMPTY_DASHBOARD, readDashboard } from '../_utils/dashboardData'

/** The rows of every card for one date window; read again when the window changes or on `refresh`. */
export function useDashboard(dateFrom: string, dateTo: string) {
  const actions = useGenericApiActions()
  const [data, setData] = useState<DashboardData>(EMPTY_DASHBOARD)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  // Only the newest request may fill the cards when the window changes quickly.
  const newest = useRef(0)

  const load = useEffectEvent(() => {
    const mine = ++newest.current
    setLoading(true)
    setError(null)
    actions.GET_REPORTS_DASHBOARD?.start({
      payload: { ...(dateFrom ? { date_from: dateFrom } : {}), ...(dateTo ? { date_to: dateTo } : {}) },
      onAfterHandle: (response: DashboardResponse) => {
        if (mine !== newest.current) return
        setData(readDashboard(response))
        setLoading(false)
      },
      onErrorHandle: () => {
        if (mine !== newest.current) return
        setError('Rapor verisi alınamadı')
        setLoading(false)
      },
    })
  })

  // `actions` is a new object on every render: as a dependency it fetched without end (211 requests per page load).
  useEffect(() => {
    load()
  }, [dateFrom, dateTo, tick])

  return { data, loading, error, refresh: () => setTick((t) => t + 1) }
}
