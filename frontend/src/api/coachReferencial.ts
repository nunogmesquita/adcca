import { authFetch } from "./authFetch";
import { API_BASE_URL } from "./http";
import type { Nivel } from "./teams";

export type PlaySide = "OFFENSIVE" | "DEFENSIVE";

export const ACTION_GROUPINGS = [
	"INDIVIDUAL_OFFENSIVE",
	"INDIVIDUAL_DEFENSIVE",
	"COLLECTIVE_OFFENSIVE",
	"COLLECTIVE_DEFENSIVE",
	"COLLECTIVE_COMPLEX",
	"GOALKEEPER",
] as const;
export type ActionGrouping = (typeof ACTION_GROUPINGS)[number];

export interface ReferencialPrinciple {
	code: string;
	name: string;
	side: PlaySide;
	/** The first level it is taught at. */
	nivel: Nivel;
	/** Codes of the fundamentos that serve it. */
	fundamentos: string[];
}

export interface ReferencialFundamento {
	code: string;
	name: string;
	detail: string | null;
	side: PlaySide;
}

export interface ReferencialAction {
	code: string;
	name: string;
	grouping: ActionGrouping;
}

/** The futsal vocabulary shared by exercises, sessions and match events. */
export interface Referencial {
	moments: { code: string; name: string }[];
	principles: ReferencialPrinciple[];
	fundamentos: ReferencialFundamento[];
	actions: ReferencialAction[];
}

export async function fetchReferencial(): Promise<Referencial> {
	const response = await authFetch(`${API_BASE_URL}/api/v1/coach/referencial`);
	return response.json();
}
