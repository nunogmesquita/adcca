import type {
	ActivityChangePreview,
	ActivityChoice,
	ActivityChoices,
	ActivityRemovalPreview,
	AthleteActivities,
	AthleteActivity,
	AthleteActivityTeam,
	TeamChoice,
} from "@/api/athleteActivities";
import type { AthleteDetail } from "@/api/athletes";

/** Martim, 12, with his mother as guardian: what the tests of his activities start from. */
export const MARTIM = {
	id: "ath-1",
	name: "Martim Costa Faria",
	gender: "M",
	parent: { id: "par-1", name: "Carla Dias Faria", relation: "MAE" },
	deletedAt: null,
} as unknown as AthleteDetail;

export function team(over: Partial<AthleteActivityTeam> = {}): AthleteActivityTeam {
	return {
		teamId: "team-infantis-a",
		activityId: "futsal-infantis",
		name: "Infantis A",
		level: "Infantis",
		jerseyNumber: 7,
		position: null,
		playsUp: false,
		...over,
	};
}

export function activity(over: Partial<AthleteActivity> = {}): AthleteActivity {
	return {
		enrollmentId: "enr-futsal",
		season: "2026/2027",
		activityId: "futsal-infantis",
		sport: "Futsal",
		level: "Infantis",
		status: "ACTIVE",
		teams: [team()],
		waitingFor: null,
		replaces: [],
		...over,
	};
}

export function activities(
	list: AthleteActivity[] = [activity()],
	over: Partial<AthleteActivities> = {},
): AthleteActivities {
	return { seasons: ["2026/2027"], activities: list, consentsOnFile: true, ...over };
}

export function choice(over: Partial<ActivityChoice> = {}): ActivityChoice {
	return {
		activityId: "futsal-infantis",
		sport: "Futsal",
		level: "Infantis",
		places: "ALLOW",
		enrolled: true,
		playsUp: false,
		defaultTeamId: null,
		hasTeams: true,
		...over,
	};
}

function teamChoice(teamId: string, name: string, sport: string, level: string): TeamChoice {
	return { teamId, activityId: `${sport}-${level}`.toLowerCase(), name, sport, level };
}

/** Futsal in Infantis (his own) and Iniciados (playing up), and Voleibol in Infantis. */
export function choices(over: Partial<ActivityChoices> = {}): ActivityChoices {
	return {
		activities: [
			choice(),
			choice({
				activityId: "futsal-iniciados",
				level: "Iniciados",
				enrolled: false,
				playsUp: true,
				defaultTeamId: "team-iniciados",
			}),
			choice({
				activityId: "voleibol-infantis",
				sport: "Voleibol",
				enrolled: false,
				defaultTeamId: "team-voleibol",
			}),
		],
		teams: [
			teamChoice("team-infantis-a", "Infantis A", "Futsal", "Infantis"),
			teamChoice("team-infantis-b", "Infantis B", "Futsal", "Infantis"),
			teamChoice("team-iniciados", "Iniciados", "Futsal", "Iniciados"),
			teamChoice("team-voleibol", "Voleibol Infantis", "Voleibol", "Infantis"),
		],
		...over,
	};
}

export function changePreview({
	cost,
	...over
}: Partial<Omit<ActivityChangePreview, "cost">> & {
	cost?: Partial<ActivityChangePreview["cost"]>;
} = {}): ActivityChangePreview {
	return {
		waitlisted: false,
		cost: {
			monthlyBefore: 25,
			monthlyAfter: 30,
			fixedFee: null,
			suspended: false,
			billedFrom: "2027-01",
			firstMonth: null,
			initialFees: 0,
			invoicedToday: false,
			alreadyBilledMonth: null,
			...cost,
		},
		promotes: false,
		keeps: [],
		stopsWaitingFor: [],
		ends: [],
		...over,
	};
}

export function removalPreview(over: Partial<ActivityRemovalPreview> = {}): ActivityRemovalPreview {
	return {
		monthlyBefore: 45,
		monthlyAfter: 25,
		promotes: false,
		invoices: [],
		athleteArchived: false,
		parentArchived: false,
		pendingPurchases: [],
		...over,
	};
}
