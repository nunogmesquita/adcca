import type { Agenda, AgendaGame } from "@/api/agenda";

/** A public agenda game for tests: Futsal, Infantis A, at home on Saturday 14 November at 10:00. */
export function agendaGame(over: Partial<AgendaGame> = {}): AgendaGame {
	return {
		id: "g1",
		sport: "Futsal",
		teamName: "Infantis A",
		homeAway: "HOME",
		opponent: { name: "GD Fontelo", initials: "GF", crestUrl: null },
		startsAt: "2026-11-14T10:00:00Z",
		endsAt: "2026-11-14T11:30:00Z",
		timeTbd: false,
		venue: "Pavilhão do Colégio das Caldinhas",
		mapsLink: "https://www.google.com/maps/search/?api=1&query=Caldinhas",
		status: "SCHEDULED",
		official: true,
		competition: "Distrital AF Braga",
		round: "6",
		state: "UPCOMING",
		score: null,
		live: null,
		...over,
	};
}

export function agenda(over: Partial<Agenda> = {}): Agenda {
	return {
		weekStart: "2026-11-09",
		weekEnd: "2026-11-15",
		games: [],
		upcoming: [],
		upcomingFrom: null,
		results: [],
		resultsWeekStart: null,
		featured: null,
		anyLive: false,
		...over,
	};
}
