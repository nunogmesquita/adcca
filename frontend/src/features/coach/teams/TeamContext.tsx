import { createContext, useContext } from "react";

export interface TeamContextValue {
	teamId: string;
	teamName: string;
	sport: string;
	level: string;
	/** When the team usually trains, shown when its calendar is first set up. */
	schedule?: { weekday: string; startTime: string; endTime: string }[];
	/** The staff changed on the staff page; the header above the tabs shows the new people. */
	onStaffChange?: (staff: { id: string; name: string }[]) => void;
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
