import type { useGenericApiActions } from '@/app/_hooks/UseNucleusApi'

/** The generated action layer, as the header's request helpers receive it. */
export type HeaderApiActions = ReturnType<typeof useGenericApiActions>
