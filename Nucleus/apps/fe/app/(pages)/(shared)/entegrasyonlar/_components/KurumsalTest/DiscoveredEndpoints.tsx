import type { KurumsalTestView } from "../../_utils/kurumsalResults";

/* The addresses the server found at the IdP, so the SSO team can compare them with its own console. */
export function DiscoveredEndpoints({ view }: { view: KurumsalTestView }) {
  const rows = [
    ["Authorization", view.authorizationEndpoint],
    ["Token", view.tokenEndpoint],
    ["Anahtarlar (JWKS)", view.jwksUri],
    ["Çıkış", view.endSessionEndpoint],
  ].filter(([, value]) => value);
  if (rows.length === 0) return null;
  return (
    <dl className="mt-3 flex flex-col gap-2 border-t border-emerald-300 pt-2 dark:border-emerald-900/70">
      {rows.map(([label, value]) => (
        <div key={label} className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:gap-3">
          <dt className="shrink-0 font-semibold sm:w-36">{label}</dt>
          <dd className="min-w-0 break-all font-mono text-[11px] sm:text-xs">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
