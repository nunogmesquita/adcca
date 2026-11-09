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

const everything = { diagrams: true, handFill: true, internalNotes: true };
const nothing = { diagrams: false, handFill: false, internalNotes: false };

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
	game: { homeAway: "AWAY", opponent: "GD Vilar", travel: "Carrinhas", trainsOnDay: false },
} as TeamEvent;
const events = [training, game];

const plan: SeasonPlan = {
	competitiveStart: "2026-10-03",
	competitiveEnd: "2027-05-29",
	objectives: "Subir de nível",
	questions: null,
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
	sessions: [{ eventId: "t1", goals: [], parts: { MAIN: ["Rondo"] }, plannedLoad: 540 }],
};

const exercise = (key: string, over: Partial<ExerciseContent> = {}) => ({
	key,
	sourceExerciseId: null,
	sourceVersion: null,
	content: {
		name: "Rondo",
		part: "MAIN",
		form: null,
		space: null,
		players: null,
		constraints: null,
		objectives: null,
		description: null,
		durationMinutes: 4,
		repetitions: 3,
		restSeconds: 90,
		diagramDocumentId: null,
		diagramUrl: null,
		details: { ...NO_DETAILS, numericalRelation: "GR+3x2+GR", lengthMeters: 20, widthMeters: 15 },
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
	it("puts the year, its periods and objectives on the season sheet", () => {
		const sheet = testSheet();
		seasonSheet(sheet, { ...common, months: ["2026-11"], plan, events, blackouts: [] });
		expect(sheet.written).toEqual(
			expect.arrayContaining(["Plano anual", "Novembro", "Contenção", "Subir de nível"]),
		);
		expect(sheet.written).toContain("ADCCA, Iniciados A, época 2026/2027");
	});

	it("shows when we play on the month, and handwriting lines only when asked", () => {
		const data = {
			...common,
			month: "2026-11",
			seasonStart: "2026-09-07",
			events,
			blackouts: [],
			blocks: plan.blocks,
			game,
		};
		const asked = testSheet(true);
		monthSheet(asked, data, everything);
		expect(asked.written).toContain("GD Vilar x ADCCA");
		expect(asked.written).toContain("Viagem: Carrinhas");
		expect(asked.written).toContain("Treinamos no dia? Não");
		expect(asked.written).toContain("Notas à mão");
		const plain = testSheet(true);
		monthSheet(plain, data, nothing);
		expect(plain.written).not.toContain("Notas à mão");
	});

	it("keeps staff notes off the week unless asked", () => {
		const data = {
			...common,
			sport: "Futsal",
			number: 9,
			monday: "2026-11-02",
			events,
			week,
			suggest: true,
			lastGame: "V 4-2, CD Monte",
		};
		const asked = testSheet(true);
		weekSheet(asked, data, everything);
		expect(asked.written).toEqual(expect.arrayContaining(["J-4", "UT 17", "Rondo", "540 UA"]));
		expect(asked.written.join(" ")).toContain("Falhas de cobertura");
		const plain = testSheet(true);
		weekSheet(plain, data, nothing);
		expect(plain.written.join(" ")).not.toContain("Falhas de cobertura");
	});

	it("fills in the UEFA C session form", () => {
		const sheet = testSheet();
		sessionSheet(sheet, session(), everything);
		expect(sheet.written).toEqual(
			expect.arrayContaining(["J-4", "N.º jogadores: GR+3x2+GR", "Volume do exercício: 12 min"]),
		);
		expect(sheet.written.join(" ")).toContain("Espaço: 20 x 15 m");
		expect(sheet.written).toContain("Para preencher no pavilhão");
		expect(sheet.written).toContain("Nota interna");
	});

	it("ticks futsal's prevention programmes, or the boxes a sport asks for", () => {
		const futsal = testSheet();
		sessionSheet(futsal, session(), everything);
		expect(futsal.written).toEqual(expect.arrayContaining(["11+", "Nordic", "Copenhagen"]));
		const volleyball = testSheet();
		sessionSheet(volleyball, session({ prevention: ["Prevenção"] }), everything);
		expect(volleyball.written).toContain("Prevenção");
		expect(volleyball.written).not.toContain("Nordic");
	});

	it("runs a long session onto a second page", () => {
		const sheet = testSheet();
		const exercises = Array.from({ length: 14 }, (_, i) => exercise(`k${i}`));
		sessionSheet(sheet, session({ draft: { ...emptyDraft(), exercises } }), nothing);
		expect(sheet.pages).toBeGreaterThan(1);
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
