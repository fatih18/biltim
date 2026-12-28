import { type Sql, transaction } from './db'

/**
 * Sign-in and mail settings live in `main.nucleus_secrets`, and nucleus's
 * /secrets routes write no audit row: nobody could tell who changed them. The
 * database writes one into `audit_logs` (the Denetim Kayıtları screen): time,
 * scope, key and, where the row says it, the person. NEVER the value, its
 * encrypted form or its preview.
 *
 * The person is `created_by` on a new row and `updated_by` on a set or a
 * rollback (both move `updated_at`). A delete carries no deleter, and a
 * master-key re-encryption leaves the last setter in `updated_by`: both are
 * recorded without a person rather than with a wrong one.
 *
 * A failure to write the log row is swallowed: saving a setting must not depend
 * on it.
 */
export const SECRETS_AUDIT_STATEMENTS: readonly string[] = [
  `create or replace function main.five_s_audit_secret_change()
returns trigger
language plpgsql
as $$
declare
  item record;
  place jsonb;
  actor uuid;
  note text := 'Entegrasyon ayarı eklendi';
  moment timestamp := (now() at time zone 'utc');
begin
  -- Reading a credential stamps last_used_at; that is no change.
  if tg_op = 'UPDATE' then
    if new.value_enc is not distinct from old.value_enc and new.is_active is not distinct from old.is_active then
      return null;
    end if;
  end if;
  begin
    if tg_op = 'DELETE' then
      item := old;
      note := 'Entegrasyon ayarı silindi (silen kişi bilinmiyor)';
    else
      item := new;
      if tg_op = 'INSERT' then
        actor := new.created_by;
      elsif new.updated_at is distinct from old.updated_at then
        actor := new.updated_by;
        note := 'Entegrasyon ayarı değiştirildi';
      else
        note := 'Entegrasyon ayarı yeniden şifrelendi';
      end if;
    end if;
    place := jsonb_build_object('scope', item.scope, 'key', item.key);
    insert into main.audit_logs
      (entity_name, operation_type, entity_id, user_id, summary, severity, category, old_values, new_values, path, created_at, "timestamp")
    values ('nucleus_secrets',
            case tg_op when 'INSERT' then 'CREATE' else tg_op end,
            item.id, actor, note || ': ' || item.scope || ' / ' || item.key, 'info', 'data_change',
            case when tg_op = 'DELETE' then place end,
            case when tg_op <> 'DELETE' then place end,
            '/secrets/' || item.scope || '/' || item.key, moment, moment);
  exception when others then
    raise warning 'five_s_audit_secret_change: denetim kaydi yazilamadi: %', sqlerrm;
  end;
  return null;
end;
$$`,
  'drop trigger if exists nucleus_secrets_audit on main.nucleus_secrets',
  `create trigger nucleus_secrets_audit
  after insert or update or delete on main.nucleus_secrets
  for each row
  execute function main.five_s_audit_secret_change()`,
]

/** False when nucleus has not created the table yet; nothing is installed then. */
export async function installSecretsAudit(sql: Sql): Promise<boolean> {
  const [found] = await sql("select to_regclass('main.nucleus_secrets') is not null as ready")
  if (found?.ready !== true) return false
  await sql("set local lock_timeout = '5s'")
  for (const statement of SECRETS_AUDIT_STATEMENTS) await sql(statement)
  return true
}

export const SECRETS_AUDIT_RETRY_MS = 15_000
export const SECRETS_AUDIT_RETRIES = 20

export type SecretsAuditBoot = {
  install: () => Promise<boolean>
  later: (run: () => void) => void
  log: { error: (line: string) => void }
}

const REAL_BOOT: SecretsAuditBoot = {
  install: () => transaction(installSecretsAudit),
  later: (run) => {
    setTimeout(run, SECRETS_AUDIT_RETRY_MS).unref()
  },
  log: console,
}

/**
 * Boot step: never throws. On a first install the table may appear after boot
 * fixes ran, so a missing table (or a failed install) is tried again for a few
 * minutes, then at the next start.
 */
export async function applySecretsAudit(boot: SecretsAuditBoot = REAL_BOOT, left = SECRETS_AUDIT_RETRIES): Promise<void> {
  let why = 'main.nucleus_secrets tablosu henüz yok'
  try {
    if (await boot.install()) return
  } catch (error) {
    why = error instanceof Error ? error.message : String(error)
  }
  if (left > 0) {
    boot.later(() => void applySecretsAudit(boot, left - 1))
    return
  }
  boot.log.error(`[boot] entegrasyon ayarı denetim kaydı kurulamadı: ${why}. Ayar değişiklikleri Denetim Kayıtları'na yazılmıyor; sonraki açılışta yeniden denenecek.`)
}
