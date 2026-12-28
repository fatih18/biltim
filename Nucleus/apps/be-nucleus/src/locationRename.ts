import { type Sql, query, transaction } from './db'
import { LOCATION_RENAME_REPAIR_SQL, LOCATION_RENAME_STATEMENTS } from './locationRenameSql'

/** A lock that cannot be had in 5 seconds fails the install instead of queueing the API behind it (same reasoning as `findingClosedAt.ts`). */
export async function installLocationRename(sql: Sql): Promise<void> {
  await sql("set local lock_timeout = '5s'")
  for (const statement of LOCATION_RENAME_STATEMENTS) await sql(statement)
}

export type LocationRenameSteps = {
  install: () => Promise<void>
  /** Returns how many audits took their location's current name. */
  repair: () => Promise<number>
}

const REAL_STEPS: LocationRenameSteps = {
  install: () => transaction(installLocationRename),
  repair: async () => (await query(LOCATION_RENAME_REPAIR_SQL)).length,
}

/** Boot step: never throws; a failure is one log line and the next start tries again. */
export async function applyLocationRename(
  steps: LocationRenameSteps = REAL_STEPS,
  log: { log: (line: string) => void; error: (line: string) => void } = console
): Promise<void> {
  try {
    await steps.install()
    const repaired = await steps.repair()
    if (repaired > 0) log.log(`[boot] ${repaired} denetime lokasyonunun güncel adı yazıldı`)
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error)
    log.error(`[boot] lokasyon adı takibi kurulamadı: ${why}. Adı değişen lokasyonun eski bulgu ve denetimleri eski adda kalır; sonraki açılışta yeniden denenecek.`)
  }
}
