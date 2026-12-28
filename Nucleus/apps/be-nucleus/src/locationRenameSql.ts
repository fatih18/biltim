/**
 * Findings and audits name their location as TEXT (no foreign key), so a renamed
 * location left its history behind: the dashboard showed 0 findings for the new
 * name and "Tanımsız" for the old one, and the field manager stopped seeing the
 * old findings. The database moves them in the same transaction as the rename,
 * whoever writes it.
 *
 * Nothing here touches `updated_at`, `status` or `completed_at`: the "audit
 * edited" bell and mail key on `updated_at`, so a rename announces nothing and
 * the closing-date trigger does not run.
 *
 * Rows are matched by NAME only when no other location (active or not) has the
 * old name or the new one: the first would move another place's history, the
 * second would merge two histories for good. An audit that carries the
 * location's id follows by the id, and takes its own findings with it: left
 * behind, they would be split from their audit for good (the repair only looks
 * at audits whose name is still stale).
 *
 * Not reached: a form still queued on a tablet writes the old name when it is
 * sent. A planned audit among them has the id and is repaired at the next start;
 * a single finding without the id stays under the old name.
 */

/** `locationKey` of routes/locationMatch.ts, in SQL. `translate`, not `lower`: under the C collation `lower` leaves Ç, Ş, İ as they are. */
export const LOCATION_KEY_FUNCTION = String.raw`create or replace function main.five_s_location_key(value text)
returns text
language sql
immutable
as $$
  select replace(lower(translate(
    btrim(regexp_replace(
      regexp_replace(normalize(coalesce(value, ''), NFC), E'[\u200B-\u200D\u2060\uFEFF\u0307]', '', 'g'),
      E'[\t\n\u000B\f\r \u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+', ' ', 'g'), ' '),
    'İIÇĞÖŞÜÂÎÛ', 'iiçğöşüâîû')), 'ı', 'i')
$$`

/** `form_title` of a finding raised inside an audit is "<lokasyon> · <dd.mm.yyyy>". */
const DAY_SUFFIX = String.raw`' · [0-9]{2}\.[0-9]{2}\.[0-9]{4}$'`
const titlePlace = (column: string): string => `main.five_s_location_key(regexp_replace(${column}, ${DAY_SUFFIX}, ''))`
const titled = (column: string): string => `${column} ~ ${DAY_SUFFIX}`

/** Is audit `a` renamed because it carries the renamed location's id (inside the trigger)? */
const FOLLOWS_BY_ID = `a.location_id = new.id
             and (main.five_s_location_key(a.department_name) = old_key
                  or not exists (select 1 from main.five_s_locations o
                                  where o.id <> new.id
                                    and main.five_s_location_key(o.name) = main.five_s_location_key(a.department_name)))`

const FOLLOW_FUNCTION = `create or replace function main.five_s_follow_location_rename()
returns trigger
language plpgsql
as $$
declare
  old_key text := main.five_s_location_key(old.name);
  new_key text := main.five_s_location_key(new.name);
  by_name boolean;
begin
  if new_key = '' then
    return null;
  end if;
  by_name := old_key <> '' and not exists (
    select 1 from main.five_s_locations o
     where o.id <> new.id and main.five_s_location_key(o.name) in (old_key, new_key));

  -- Before the audits are renamed: the name an audit still carries is one its findings may carry.
  update main.five_s_findings f
     set location_name = case when main.five_s_location_key(f.location_name) = any(s.keys) then new.name else f.location_name end,
         form_title = case when ${titled('f.form_title')} and ${titlePlace('f.form_title')} = any(s.keys)
                           then new.name || substring(f.form_title from ${DAY_SUFFIX}) else f.form_title end
    from (select a.id, array_remove(array[old_key,
                   case when ${FOLLOWS_BY_ID} then main.five_s_location_key(a.department_name) end], '') as keys
            from main.five_s_audits a
           where a.location_id = new.id) s
   where f.audit_id = s.id
     and (main.five_s_location_key(f.location_name) = any(s.keys)
          or (${titled('f.form_title')} and ${titlePlace('f.form_title')} = any(s.keys)));

  update main.five_s_audits a set department_name = new.name
   where a.department_name is distinct from new.name
     and ((${FOLLOWS_BY_ID})
       or (by_name and main.five_s_location_key(a.department_name) = old_key
             and not exists (select 1 from main.five_s_locations o where o.id = a.location_id and o.id <> new.id)));

  if by_name then
    update main.five_s_findings set location_name = new.name
     where main.five_s_location_key(location_name) = old_key and location_name is distinct from new.name;
    update main.five_s_findings set form_title = new.name || substring(form_title from ${DAY_SUFFIX})
     where ${titled('form_title')} and ${titlePlace('form_title')} = old_key;
  end if;
  return null;
end;
$$`

export const LOCATION_RENAME_STATEMENTS: readonly string[] = [
  LOCATION_KEY_FUNCTION,
  FOLLOW_FUNCTION,
  'drop trigger if exists five_s_locations_follow_rename on main.five_s_locations',
  `create trigger five_s_locations_follow_rename
  after update of name on main.five_s_locations
  for each row
  when (old.name is distinct from new.name)
  execute function main.five_s_follow_location_rename()`,
]

/**
 * Names already split by an earlier rename. Only an audit that carries the
 * location's id says for certain which place its old name meant, so only those
 * audits and their own findings are repaired; an old name that is some other
 * location's name is left alone. Repeatable: a repaired row no longer differs.
 */
export const LOCATION_RENAME_REPAIR_SQL = `with stale as (
  select a.id, main.five_s_location_key(a.department_name) as old_key, l.name as new_name
    from main.five_s_audits a
    join main.five_s_locations l on l.id = a.location_id
   where a.department_name is distinct from l.name
     and main.five_s_location_key(a.department_name) <> ''
     and main.five_s_location_key(l.name) <> ''
     and not exists (select 1 from main.five_s_locations o
                      where o.id <> l.id
                        and main.five_s_location_key(o.name) = main.five_s_location_key(a.department_name))
), findings as (
  update main.five_s_findings f
     set location_name = case when main.five_s_location_key(f.location_name) = s.old_key then s.new_name else f.location_name end,
         form_title = case when ${titled('f.form_title')} and ${titlePlace('f.form_title')} = s.old_key
                           then s.new_name || substring(f.form_title from ${DAY_SUFFIX}) else f.form_title end
    from stale s
   where f.audit_id = s.id
     and (main.five_s_location_key(f.location_name) = s.old_key
          or (${titled('f.form_title')} and ${titlePlace('f.form_title')} = s.old_key))
)
update main.five_s_audits a set department_name = s.new_name
  from stale s
 where a.id = s.id
returning a.id`
