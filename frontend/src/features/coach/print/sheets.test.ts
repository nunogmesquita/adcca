import { describe, expect, it } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import { type ExerciseContent, NO_DETAILS } from "@/api/coachLibrary";
import type { SeasonPlan } from "@/api/coachPlan";
import { emptyDraft } from "../plan/utPlan";
import { monthSheet } from "./monthSheet";
import { seasonSheet } from "./seasonSheet";
import { sessionSheet } from "./sessionSheet";
import { testSheet } from "./testSheet";
import { warmupSheet } from "./warmupSheet";
import { weekSheet } from "./weekSheet";

const everything = { diagrams: true };
const nothing = { diagrams: false };

const training = {
	id: "t1",
	type: "TRAINING",
	utNumber: 17,
	location: "Pavilhão Municipal",
	startsAt: "2026-11-03T19:00:00Z",
	endsAt: "2026-11-03T20:30:00Z",
} as TeamEvent;
const game = {
	id: "g1",
	type: "GAME",
	startsAt: "2026-11-07T11:00:00Z",
	endsAt: "2026-11-07T12:00:00Z",
	game: {
		homeAway: "AWAY",
		opponent: "GD Vilar",
		result: { goalsFor: null, goalsAgainst: null },
	},
} as TeamEvent;
const events = [training, game];

const plan: SeasonPlan = {
	competitiveStart: "2026-10-03",
	competitiveEnd: "2027-05-29",
	objectives: "Subir de nível",
	blocks: [
		{
			id: "b",
			name: "Contenção",
			startsOn: "2026-11-02",
			endsOn: "2026-11-15",
			principles: [],
			objectives: [],
		},
	],
};
const common = { team: "Iniciados A", season: "2026/2027" };
const week = {
	weekStart: "2026-11-02",
	objectives: ["Cobertura em cada 1x1"],
	lastGameNotes: "Falhas de cobertura",
	opponentNotes: null,
	sessions: [{ eventId: "t1", goals: [], parts: { MAIN: ["Rondo"] } }],
};

const exercise = (key: string, over: Partial<ExerciseContent> = {}) => ({
	key,
	sourceExerciseId: null,
	sourceVersion: null,
	content: {
		name: "Rondo",
		part: "MAIN",
		form: null,
		space: "20x15",
		players: 8,
		playersMax: 10,
		constraints: null,
		objectives: null,
		description: null,
		feedback: "Orientar o corpo",
		durationSeconds: 240,
		repetitions: 3,
		restSeconds: 90,
		diagramDocumentId: null,
		diagramUrl: null,
		details: NO_DETAILS,
		...over,
	} as ExerciseContent,
});

const session = (over = {}) => ({
	...common,
	event: training,
	draft: { ...emptyDraft(), exercises: [exercise("k")], observations: "Nota interna" },
	matchDay: "J-4",
	sessionMinutes: 90,
	principleName: () => "Contenção",
	diagrams: new Map(),
	...over,
});

describe("A4 sheets", () => {
	it("draws the Macrociclo as on screen, with competitions under the band", () => {
		const sheet = testSheet(true);
		seasonSheet(sheet, {
			...common,
			competitions: ["Campeonato Interdistrital de Braga e Viana do Castelo"],
			months: ["2026-11"],
			seasonStart: "2026-09-07",
			plan,
			events,
			blackouts: [],
		});
		// The band keeps to the season: the competition gets its own line, as on screen.
		expect(sheet.written.slice(0, 4)).toEqual([
			"Iniciados A",
			"Macrociclo",
			"2026/2027",
			"Campeonato Interdistrital de Braga e Viana do Castelo",
		]);
		expect(sheet.written).toEqual(
			expect.arrayContaining(["NOVEMBRO", "SEMANA 9", "UT 17", "@ GD Vilar", "Contenção"]),
		);
		// The objectives follow on a page of their own.
		expect(sheet.pages).toBe(2);
		expect(sheet.written).toContain("Subir de nível");
		expect(sheet.written).toContain("ADCCA, Iniciados A, época 2026/2027");
	});

	it("puts six months on a page", () => {
		const sheet = testSheet(true);
		const months = ["2026-08", "2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02"];
		seasonSheet(sheet, {
			...common,
			months,
			plan: { ...plan, objectives: null },
			events,
			blackouts: [],
		});
		expect(sheet.pages).toBe(2);
	});

	it("shows the month's games in their days, with no Quando jogamos and no handwriting lines", () => {
		const data = {
			...common,
			month: "2026-11",
			seasonStart: "2026-09-07",
			events,
			blackouts: [],
			blocks: plan.blocks,
		};
		const sheet = testSheet(true);
		monthSheet(sheet, data);
		expect(sheet.written).toContain("GD Vilar x ADCCA");
		expect(sheet.written).not.toContain("QUANDO JOGAMOS");
		expect(sheet.written.some((line) => /Viagem|Logística/.test(line))).toBe(false);
		expect(sheet.written).not.toContain("Notas à mão");
	});

	it("prints everything the Microciclo asks: objectives, both notes and the week's game", () => {
		const data = {
			...common,
			sport: "Futsal",
			number: 9,
			monday: "2026-11-02",
			events,
			week: { ...week, opponentNotes: "Defesa em Y" },
			suggest: true,
			lastGame: "V 4-2, CD Monte",
		};
		const sheet = testSheet(true);
		weekSheet(sheet, data);
		expect(sheet.written).toEqual(expect.arrayContaining(["J-4", "UT 17", "Rondo"]));
		expect(sheet.written.join(" ")).not.toContain("540 UA");
		expect(sheet.written).toEqual(
			expect.arrayContaining([
				"Cobertura em cada 1x1",
				"V 4-2, CD Monte",
				"Falhas de cobertura",
				"Adversário",
				"GD Vilar x ADCCA",
				"Defesa em Y",
			]),
		);
		expect(sheet.pages).toBe(1);
	});

	it("gives long week notes a page of their own rather than cutting them", () => {
		const sheet = testSheet(true);
		const lines = Array.from({ length: 30 }, (_, i) => `Linha ${i + 1}`);
		weekSheet(sheet, {
			...common,
			sport: "Futsal",
			number: 9,
			monday: "2026-11-02",
			events,
			week: { ...week, objectives: lines },
			suggest: false,
			lastGame: null,
		});
		expect(sheet.pages).toBe(2);
		expect(sheet.written).toEqual(expect.arrayContaining(["Linha 1", "Linha 30"]));
	});

	it("keeps a training on a holiday in the week, with Feriado over it", () => {
		const sheet = testSheet(true);
		weekSheet(sheet, {
			...common,
			sport: "Futsal",
			number: 9,
			monday: "2026-11-02",
			events: [training],
			blackouts: [
				{
					id: "h",
					season: "2026/2027",
					kind: "HOLIDAY",
					name: "Feriado",
					startDate: "2026-11-03",
					endDate: "2026-11-03",
					teamId: null,
				},
			],
			week,
			suggest: false,
			lastGame: null,
		});
		expect(sheet.written).toEqual(expect.arrayContaining(["Feriado", "UT 17"]));
	});

	it("prints the week's other events around the session, in time order", () => {
		const analysis = {
			id: "a1",
			type: "GAME_ANALYSIS",
			title: null,
			startsAt: "2026-11-03T18:00:00Z",
			endsAt: "2026-11-03T18:30:00Z",
		} as TeamEvent;
		const meeting = {
			id: "m1",
			type: "MEETING_PARENTS",
			title: "Reunião de pais",
			startsAt: "2026-11-03T21:00:00Z",
			endsAt: "2026-11-03T22:00:00Z",
		} as TeamEvent;
		const sheet = testSheet(true);
		weekSheet(sheet, {
			...common,
			sport: "Futsal",
			number: 9,
			monday: "2026-11-02",
			events: [training, analysis, meeting, game],
			week,
			suggest: false,
			lastGame: null,
		});
		const at = (value: string) => sheet.written.indexOf(value);
		expect(at("Antes")).toBeGreaterThan(-1);
		expect(at("Depois")).toBeGreaterThan(-1);
		expect(at("Análise de jogo")).toBeLessThan(at("UT 17"));
		expect(at("Reunião de pais")).toBeGreaterThan(-1);
		expect(sheet.written).toContain("18h00");
	});

	it("fills in the UEFA C session form", () => {
		const sheet = testSheet();
		sessionSheet(sheet, session(), everything);
		expect(sheet.written).toEqual(
			expect.arrayContaining([
				"J-4",
				"N.º jogadores: 8–10",
				"Aspetos a realçar: Orientar o corpo",
				"Volume do exercício: 12 min",
			]),
		);
		expect(sheet.written.join(" ")).toContain("Espaço: 20x15");
		expect(sheet.written).not.toContain("Para preencher no pavilhão");
		expect(sheet.written).not.toContain("Nota interna");
	});

	it("runs a long session onto a second page", () => {
		const sheet = testSheet();
		const exercises = Array.from({ length: 14 }, (_, i) => exercise(`k${i}`));
		sessionSheet(sheet, session({ draft: { ...emptyDraft(), exercises } }), nothing);
		expect(sheet.pages).toBeGreaterThan(1);
	});

	it("puts the goalkeepers' exercises on a page of their own", () => {
		const draft = {
			...emptyDraft(),
			exercises: [
				exercise("f", { name: "Rondo de campo" }),
				exercise("g", { name: "Saídas aos cruzamentos", details: { goalkeeper: true } }),
			],
		};
		const sheet = testSheet();
		sessionSheet(sheet, session({ draft }), nothing);
		expect(sheet.pages).toBe(2);
		const at = (value: string) => sheet.written.indexOf(value);
		expect(at("Rondo de campo")).toBeLessThan(at("Saídas aos cruzamentos"));
		expect(sheet.written.some((w) => w.includes("Guarda-redes"))).toBe(true);
		const fieldOnly = testSheet();
		sessionSheet(
			fieldOnly,
			session({ draft: { ...draft, exercises: [draft.exercises[0]!] } }),
			nothing,
		);
		expect(fieldOnly.pages).toBe(1);
	});

	it("draws a diagram only when asked and only if it could be read", () => {
		const diagrams = new Map([["d1", { data: "png", ratio: 2 }]]);
		const draft = {
			...emptyDraft(),
			exercises: [exercise("k", { diagramDocumentId: "d1" })],
		};
		const asked = testSheet();
		sessionSheet(asked, session({ draft, diagrams }), everything);
		expect(asked.written).toContain("[image]");
		const plain = testSheet();
		sessionSheet(plain, session({ draft, diagrams }), nothing);
		expect(plain.written).not.toContain("[image]");
	});

	it("says when a game's warm-up starts", () => {
		const block = { text: null, sourceExerciseId: null, joined: false };
		const sheet = testSheet();
		warmupSheet(sheet, {
			...common,
			game,
			content: {
				field: [{ ...block, title: "Ativar", minutes: 24 }],
				goalkeeper: [{ ...block, title: "Figuras", minutes: 20 }],
			},
		});
		expect(sheet.written).toContain("GD Vilar");
		expect(sheet.written.join(" ")).toContain("Começa às 10h30, 24 min");
		expect(sheet.written.join(" ")).toContain("Ativar, 24 min");
	});
});
