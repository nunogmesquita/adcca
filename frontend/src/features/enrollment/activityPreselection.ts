import { useLocation, useSearchParams } from "react-router";

export interface PreselectedActivity {
	readonly sport: string;
	readonly level: string;
}

/** The enrolment link for one activity, as offered from Horários and the home finder. */
export function enrollmentLink(activity: PreselectedActivity): string {
	const params = new URLSearchParams({ modalidade: activity.sport, escalao: activity.level });
	return `/inscricoes?${params}`;
}

/** The activity the visitor chose before starting the form (?modalidade=&escalao=), if any. */
export function usePreselectedActivity(): PreselectedActivity | null {
	const [params] = useSearchParams();
	const sport = params.get("modalidade");
	const level = params.get("escalao");
	return sport && level ? { sport, level } : null;
}

/** Keeps the chosen activity in the URL while moving between the enrolment pages. */
export function useForwardPreselection(): (path: string) => string {
	const { search } = useLocation();
	return (path) => `${path}${search}`;
}
