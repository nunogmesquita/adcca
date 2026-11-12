import { createContext, useContext } from "react";
import type { TeamCompetition } from "@/api/coachTeams";
import type { AgeRules, Nivel, TeamFeatures } from "@/api/teams";
import type { HeaderPerson } from "../components/TeamHubHeader";
import { featuresOfSport } from "./teamFeatures";

export interface TeamContextValue {
	teamId: string;
	teamName: string;
	sport: string;
	level: string;
	/** Null for other sports and the youngest escalões. Unknown when opened with no connection. */
	nivel?: Nivel | null;
	/** What the team's escalão records. Unknown when opened with no connection. */
	ageRules?: AgeRules | null;
	/** What the coach portal has for this team; read it with `useTeamFeatures`. */
	features?: TeamFeatures;
	/** The tactics it plays. Unknown when opened with no connection. */
	tactics?: string[];
	/** When the team usually trains, shown when its calendar is first set up. */
	schedule?: { weekday: string; startTime: string; endTime: string }[];
	/**
	 * The team's competition this season, the one place it is set (in the macrociclo) and the one
	 * every page reads. Null when the team has none; unknown (left out) while it loads.
	 */
	competition?: TeamCompetition | null;
	/** The competition was saved or removed. */
	onCompetitionChange?: (competition: TeamCompetition | null) => void;
	/** The staff changed on the staff page; the header above the tabs shows the new people. */
	onStaffChange?: (staff: HeaderPerson[]) => void;
}

const TeamContext = createContext<TeamContextValue | null>(null);

export function TeamProvider({
	value,
	children,
}: Readonly<{ value: TeamContextValue; children: React.ReactNode }>) {
	return <TeamContext.Provider value={value}>{children}</TeamContext.Provider>;
}

export function useTeamContext(): TeamContextValue {
	const ctx = useContext(TeamContext);
	if (!ctx) {
		throw new Error("useTeamContext must be used within a TeamProvider");
	}
	return ctx;
}

/** The team's features, or its sport's when they are unknown (opened with no connection). */
export function useTeamFeatures(): TeamFeatures {
	const { features, sport } = useTeamContext();
	return features ?? featuresOfSport(sport);
}
