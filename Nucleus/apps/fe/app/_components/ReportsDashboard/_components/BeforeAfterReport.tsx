'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useGenericApiActions } from '@/app/_hooks/UseNucleusApi'
import { useGetUserRole } from '@/app/_hooks/user/useGetUserRole'
import { useMyScope } from '@/app/_hooks/user/useMyScope'
import { resolvePhotoUrl } from '@/app/_utils/photos'
import type { Condition } from '@/app/_utils/readAllPages'
import { CENTRAL_ROLES, hasPrivilege } from '@/app/_utils/routeAccess'
import { type PhotoFinding, readPhotoFindings } from '../_utils/beforeAfterRead'
import { BeforeAfterTile } from './BeforeAfterTile'
import { RowsSkeleton } from './ReportCard'

/** How many findings the card shows; the Excel lists them all. */
export const BEFORE_AFTER_SHOWN = 12

export function BeforeAfterReport({ dateFrom, dateTo }: { dateFrom: string; dateTo: string }) {
  const actions = useGenericApiActions()
  const [rows, setRows] = useState<PhotoFinding[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const { roles, isGod, isLoading: rolesLoading } = useGetUserRole()
  const { scope, failed: scopeFailed } = useMyScope()

  /*
   * A field manager sees the findings of their own locations here, as on every
   * other card and in the register (#7/#24). Nothing is asked until we know
   * whose findings to ask for, and a scope that could not be read matches
   * nothing, not everything.
   */
  const roleNames = roles.map((r) => r.name)
  const scoped = hasPrivilege(roleNames, ['field manager']) && !hasPrivilege(roleNames, CENTRAL_ROLES, isGod)
  const ready = !rolesLoading && (!scoped || !!scope || scopeFailed)

  // Only the newest request may fill the card when the date window changes quickly.
  const requestSeq = useRef(0)

  const load = useEffectEvent(() => {
    const mine = ++requestSeq.current
    const places = scoped ? (scope?.fieldManagerLocationNames ?? []) : null
    if (places && places.length === 0) {
      setRows([])
      setStatus('ready')
      return
    }
    // The Excel's set: active closed findings in the dashboard's window.
    const filters: Condition[] = [
      { field: 'status', operator: 'eq', value: 'closed' },
      { field: 'is_active', operator: 'eq', value: true },
      ...(places ? [{ field: 'location_name', operator: 'in', value: places }] : []),
      ...(dateFrom ? [{ field: 'detected_date', operator: 'gte', value: dateFrom }] : []),
      ...(dateTo ? [{ field: 'detected_date', operator: 'lte', value: dateTo }] : []),
    ]
    setStatus('loading')
    readPhotoFindings({
      start: (request) => actions.GET_FIVE_S_FINDINGS?.start(request),
      filters,
      want: BEFORE_AFTER_SHOWN,
      isCurrent: () => mine === requestSeq.current,
      onDone: (found) => {
        setRows(found)
        setStatus('ready')
      },
      onError: () => setStatus('failed'),
    })
  })

  useEffect(() => {
    if (ready) load()
  }, [ready, scoped, scope, dateFrom, dateTo])

  if (status === 'loading') return <RowsSkeleton />
  if (status === 'failed') return <p className="text-xs text-rose-700 dark:text-rose-300">Fotoğraflı bulgular okunamadı.</p>
  if (rows.length === 0)
    return <p className="text-xs text-slate-600 dark:text-slate-400">Öncesi/sonrası fotoğraflı kapatılmış bulgu bulunamadı.</p>

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map((f) => (
        <BeforeAfterTile key={f.id} finding={f} before={resolvePhotoUrl(f.before)} after={resolvePhotoUrl(f.after)} />
      ))}
    </div>
  )
}
