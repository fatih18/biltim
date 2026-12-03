type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type SsoStatus = { microsoft: boolean; kurumsal: boolean };

const NONE: SsoStatus = { microsoft: false, kurumsal: false };

function asRecord(value: Json | undefined): { [key: string]: Json } | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  return value;
}

/**
 * `GET /biltim/sso` answers `{ microsoft, kurumsal }`, possibly wrapped once more
 * as `{ data }`. An older backend without `kurumsal` reads as false; anything
 * unreadable is both false.
 */
export function readSsoStatus(body: Json | null | undefined): SsoStatus {
  const outer = asRecord(body ?? undefined);
  if (!outer) return NONE;
  const inner = asRecord(outer.data);
  return {
    microsoft: outer.microsoft === true || inner?.microsoft === true,
    kurumsal: outer.kurumsal === true || inner?.kurumsal === true,
  };
}
