import { useLocation, useSearchParams } from "react-router";
import type { ActivitySelection } from "@/api/client";

/** The enrolment link for one activity, as offered from Horários and the home finder. */
export function enrollmentLink(activity: ActivitySelection): string {
	const params = new URLSearchParams({ modalidade: activity.sport, escalao: activity.level });
	return `/inscricoes?${params}`;
}

/** The activity the visitor chose before starting the form (?modalidade=&escalao=), if any. */
export function usePreselectedActivity(): ActivitySelection | null {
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
