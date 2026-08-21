import { createContext, useContext } from "react";

export interface TeamContextValue {
	teamId: string;
	teamName: string;
	sport: string;
	level: string;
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
