import type {
	Certification,
	Dossier,
	DossierPart,
	EvaluatedPlayer,
	PlayerEvaluation,
	TeamEvaluations,
	WeekMapTeam,
} from "@/api/certification";
import type { TeamEvent } from "@/api/coachCalendar";

const PARTS: DossierPart[] = [
	"BEHAVIOUR_1",
	"BEHAVIOUR_2",
	"OBJECTIVES",
	"BLOCKS",
	"WEEKS",
	"SESSIONS",
	"ATTENDANCE",
	"CALL_UPS",
	"GAME_EVALUATIONS",
	"MATERIALS",
];

export const weekTeam = (over: Partial<WeekMapTeam> = {}): WeekMapTeam => ({
	teamId: "t1",
	name: "Iniciados A",
	level: "Iniciados",
	location: "Pavilhão das Caldinhas",
	athletes: 14,
	needsFullCourt: true,
	slots: [
		{ weekday: "MONDAY", startTime: "18:00", endTime: "19:30", minutes: 90, courtShare: "FULL" },
		{ weekday: "WEDNESDAY", startTime: "18:00", endTime: "19:30", minutes: 90, courtShare: "HALF" },
	],
	...over,
});

export const savedFile = (name: string) => ({
	documentId: `doc-${name}`,
	fileName: `${name}.pdf`,
	savedAt: "2026-12-20T10:00:00Z",
	url: `https://files.example/${name}`,
});

export const certification = (over: Partial<Certification> = {}): Certification => ({
	season: "2026/2027",
	teams: [
		{
			id: "t1",
			name: "Iniciados A",
			level: "Iniciados",
			athletes: 14,
			checks: PARTS.map((part) => ({ part, done: part === "SESSIONS" ? 3 : 1, total: 1 })).map(
				(check) => (check.part === "SESSIONS" ? { ...check, total: 5 } : check),
			),
			dossier: null,
		},
	],
	injuries: 2,
	injuryRegister: null,
	weekMap: null,
	completedWeekMap: null,
	weekMapFinished: false,
	map: [weekTeam()],
	...over,
});

export const evaluation = (over: Partial<PlayerEvaluation> = {}): PlayerEvaluation => ({
	commitment: 5,
	respect: 4,
	teamwork: 4,
	autonomy: 3,
	performance: 4,
	comment: "Muito empenhada",
	...over,
});

export const evaluatedPlayer = (over: Partial<EvaluatedPlayer> = {}): EvaluatedPlayer => ({
	athleteId: "a1",
	name: "Ana Sousa",
	jerseyNumber: 7,
	attendancePercent: 92,
	rounds: {},
	...over,
});

export const teamEvaluations = (over: Partial<TeamEvaluations> = {}): TeamEvaluations => ({
	teamId: "t1",
	teamName: "Iniciados A",
	season: "2026/2027",
	withPerformance: true,
	players: [
		evaluatedPlayer(),
		evaluatedPlayer({ athleteId: "a2", name: "Rui Dias", jerseyNumber: null }),
	],
	...over,
});

const training = {
	id: "ut1",
	type: "TRAINING",
	utNumber: 1,
	planSaved: true,
	startsAt: "2026-09-07T17:00:00Z",
	endsAt: "2026-09-07T18:30:00Z",
} as TeamEvent;
const game = {
	id: "g1",
	type: "GAME",
	startsAt: "2026-09-12T10:00:00Z",
	endsAt: "2026-09-12T11:00:00Z",
	game: {
		homeAway: "HOME",
		opponent: "GD Vilar",
		status: "SCHEDULED",
		result: { goalsFor: 4, goalsAgainst: 2 },
	},
} as TeamEvent;

export const dossier = (over: Partial<Dossier> = {}): Dossier => ({
	teamId: "t1",
	teamName: "Iniciados A",
	sport: "Futsal",
	level: "Iniciados",
	season: "2026/2027",
	coaches: ["Mister Costa"],
	withPerformance: true,
	competitions: ["Campeonato Distrital, 1.ª Fase"],
	players: [
		{
			athleteId: "a1",
			name: "Ana Sousa",
			birthDate: "2013-03-01",
			jerseyNumber: 7,
			position: "ALA",
			height: 152,
			weight: 44,
			photoUrl: null,
			sessions: 1,
			attended: 1,
			percent: 100,
			evaluations: { 1: evaluation() },
		} as Dossier["players"][number],
	],
	plan: {
		competitiveStart: null,
		competitiveEnd: null,
		objectives: "Evoluir na tomada de decisão",
		blocks: [
			{
				id: "b1",
				name: "Contenção",
				startsOn: "2026-09-01",
				endsOn: "2026-09-30",
				principles: [],
				objectives: ["Pressão ao portador"],
			},
		],
	},
	calendar: {
		settings: {
			trainingStart: "2026-09-07",
			trainingEnd: "2027-06-30",
			defaultStart: "2026-09-07",
			defaultEnd: "2027-06-30",
			configured: true,
			generatedAt: null,
		},
		events: [training, game],
		blackouts: [],
		notes: [],
	},
	weeks: [
		{
			weekStart: "2026-09-07",
			objectives: ["Pressão alta"],
			lastGameNotes: null,
			opponentNotes: null,
			sessions: [],
		},
	],
	sessions: [
		{
			eventId: "ut1",
			plan: {
				exists: true,
				version: 0,
				objectives: "Pressão",
				material: "Apito",
				observations: null,
				exercises: [],
				updatedByName: null,
				updatedAt: null,
			},
		},
	],
	attendance: [{ eventId: "ut1", athleteId: "a1", status: "PRESENT" }],
	games: [
		{
			eventId: "g1",
			called: ["Ana Sousa"],
			ratings: { "1": { SPACING: "SIM", CONTENCAO: "PARCIAL" } },
			notes: "Boa reação à perda",
		},
	],
	...over,
});
