import { useEffect, useState } from "react";
import { type AthleteMatchResponse, matchAthlete } from "@/api/client";
import { validateCc, validateNif } from "@/utils/validation";

const DEBOUNCE_MS = 500;

export interface AthleteMatchInput {
	name: string;
	birthDate: string;
	nif: string;
	cc: string;
}

/**
 * Debounced duplicate-athlete check for the enrollment form. Fires only once there is enough
 * signal to match on (a birth date, with a name or a valid strong ID: the endpoint never matches
 * without the birth date), debounces typing, and cancels any
 * in-flight request when inputs change again. Returns the latest CONFIDENT match, or null.
 *
 * NEAR_MISS is never returned to the public form (the backend collapses it to NONE); it is handled
 * silently at enrollment time. Only a CONFIDENT match drives the redirect UX.
 *
 * @param input
 * @param enabled pass false to disable the check entirely (e.g. on the renewal flow, where the
 *   athlete is already known)
 */
export function useAthleteMatchCheck(
	input: AthleteMatchInput,
	enabled = true,
): AthleteMatchResponse | null {
	const [match, setMatch] = useState<AthleteMatchResponse | null>(null);
	const { name, birthDate, nif, cc } = input;

	useEffect(() => {
		if (!enabled) {
			setMatch(null);
			return;
		}

		const hasNameDob = name.trim().length > 0 && birthDate.length > 0;
		const hasValidId = (nif.length > 0 && validateNif(nif)) || (cc.length > 0 && validateCc(cc));

		if (birthDate.length === 0 || (!hasNameDob && !hasValidId)) {
			setMatch(null);
			return;
		}

		const controller = new AbortController();
		const timer = setTimeout(() => {
			matchAthlete(
				{
					name: name.trim() || undefined,
					birthDate,
					nif: nif || undefined,
					cc: cc || undefined,
				},
				controller.signal,
			)
				.then((result) => {
					if (result.tier === "CONFIDENT") {
						setMatch(result);
					} else {
						setMatch(null);
					}
				})
				.catch(() => {
					// Network/abort errors are non-fatal: the failsafe is best-effort UX, the
					// server re-checks at submit time regardless.
				});
		}, DEBOUNCE_MS);

		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	}, [enabled, name, birthDate, nif, cc]);

	return match;
}
