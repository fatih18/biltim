import { claimNameProblem, matchDomainProblem, requiredClaimsProblem } from "../../_utils/kurumsalClaims";
import type { KurumsalProfileView } from "../../_utils/kurumsalSettings";
import { HINT } from "../../_utils/kurumsalStyle";
import { MATCH_NOTE, matchPresets } from "../../_utils/kurumsalUserText";
import { KurumsalValueBox } from "../KurumsalValueBox";

const DEFAULT_MATCH = { oidc: "email", saml: "NameID" };

/* "Eşleşme": which attribute recognises the person, and what a sign-in must carry. */
export function ClaimMapping({ profile }: { profile: KurumsalProfileView }) {
  const { effective, method } = profile;
  return (
    <div className="flex flex-col gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Eşleşme</h4>
      <p className={HINT}>{MATCH_NOTE}</p>
      <ul className="flex flex-col">
        <KurumsalValueBox
          profile={profile}
          fieldKey="matchClaim"
          presets={matchPresets(method)}
          validate={claimNameProblem}
          effective={effective.matchClaim || DEFAULT_MATCH[method]}
        />
        <KurumsalValueBox profile={profile} fieldKey="matchDomain" validate={matchDomainProblem} />
        <KurumsalValueBox profile={profile} fieldKey="nameClaim" validate={claimNameProblem} />
        <KurumsalValueBox profile={profile} fieldKey="requiredClaims" multiline validate={requiredClaimsProblem} />
      </ul>
    </div>
  );
}
