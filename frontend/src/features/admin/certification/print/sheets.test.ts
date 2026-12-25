import { describe, expect, it } from "vitest";
import { testSheet } from "@/features/coach/print/testSheet";
import { dossier, weekTeam } from "../testData";
import { injurySheet, weekMapSheet } from "./clubSheets";
import {
	attendanceSheet,
	coverSheet,
	gamesSheet,
	materialsSheet,
	objectivesSheet,
	playersSheet,
	squadSheet,
} from "./dossierSheets";
import { table } from "./tableSheet";

describe("table", () => {
	const columns = [{ label: "Coluna", share: 1 }];

	it("repeats its header on every page it runs onto", () => {
		const sheet = testSheet();
		const rows = Array.from({ length: 120 }, (_, i) => [`Linha ${i}`]);
		table(sheet, columns, rows, 20, {
			newPage: () => {
				sheet.addPage();
				return 20;
			},
		});
		expect(sheet.pages).toBeGreaterThan(1);
		expect(sheet.written.filter((text) => text === "Coluna")).toHaveLength(sheet.pages);
		expect(sheet.written).toContain("Linha 119");
	});

	it("splits a row taller than a page without losing a line", () => {
		const sheet = testSheet();
		const long = Array.from({ length: 200 }, (_, i) => `L${i}`).join("\n");
		table(sheet, columns, [[long]], 20, {
			newPage: () => {
				sheet.addPage();
				return 20;
			},
		});
		expect(sheet.written.filter((text) => /^L\d+$/.test(text))).toHaveLength(200);
	});
});

describe("club sheets", () => {
	it("writes the register in FPF's columns", () => {
		const sheet = testSheet(true);
		injurySheet(sheet, {
			season: "2026/2027",
			rows: [
				{
					startedOn: "2026-10-03",
					athlete: "Ana Sousa",
					level: "Iniciados",
					kind: "ENTORSE",
					bodyPart: "TORNOZELO",
					description: "Queda",
					notes: "Gelo e repouso",
					returnedOn: "2026-10-12",
					recordedBy: "Mister Costa",
				},
			],
		});
		expect(sheet.written).toEqual(
			expect.arrayContaining([
				"Ocorrência",
				"03/10/2026",
				"Entorse, Tornozelo",
				"Queda",
				"Gelo e repouso",
				"12/10/2026",
				"Mister Costa",
			]),
		);
	});

	it("maps each place apart, with the days it is used", () => {
		const sheet = testSheet(true);
		weekMapSheet(sheet, {
			season: "2026/2027",
			teams: [
				weekTeam(),
				weekTeam({ teamId: "t2", name: "Petizes A", location: "Escola", athletes: 9 }),
				weekTeam({ teamId: "t3", name: "Sem treinos", slots: [] }),
			],
		});
		expect(sheet.pages).toBe(2);
		expect(sheet.written).toEqual(
			expect.arrayContaining([
				"Pavilhão das Caldinhas",
				"Escola",
				"Segunda",
				"Campo inteiro",
				"14",
			]),
		);
		expect(sheet.written).not.toContain("Terça");
		expect(sheet.written).not.toContain("Sem treinos");
	});
});

describe("dossier sheets", () => {
	it("leaves the coordinator's lines blank on the cover", () => {
		const sheet = testSheet();
		coverSheet(sheet, dossier(), [{ title: "Plantel", page: 2 }]);
		expect(sheet.written).toEqual(
			expect.arrayContaining(["1. Plantel", "2", "Mister Costa", "Nome", "Assinatura"]),
		);
	});

	it("shows each player with both evaluations", () => {
		const sheet = testSheet();
		squadSheet(sheet, dossier());
		playersSheet(sheet, dossier(), new Map());
		expect(sheet.written).toEqual(
			expect.arrayContaining([
				"01/03/2013",
				"7. Ana Sousa",
				"Presenças: 1 de 1 treinos (100%)",
				"Rendimento",
				"1.ª avaliação: Muito empenhada",
			]),
		);
	});

	it("leaves the performance out below Sub-15", () => {
		const sheet = testSheet();
		playersSheet(sheet, dossier({ withPerformance: false }), new Map());
		expect(sheet.written).not.toContain("Rendimento");
	});

	it("sets the objectives against the trainings planned", () => {
		const sheet = testSheet();
		objectivesSheet(sheet, dossier());
		expect(sheet.written).toEqual(
			expect.arrayContaining([
				"Evoluir na tomada de decisão",
				"Pressão ao portador",
				"Pressão alta",
				"1 de 1 treinos com plano",
			]),
		);
	});

	it("marks who came to each training", () => {
		const sheet = testSheet(true);
		attendanceSheet(sheet, dossier());
		expect(sheet.written).toEqual(expect.arrayContaining(["07", "Ana Sousa", "P"]));
	});

	it("shows a game's call-up, result and evaluation in words", () => {
		const sheet = testSheet();
		gamesSheet(sheet, dossier(), () => "Contenção");
		expect(sheet.written).toEqual(
			expect.arrayContaining([
				"12/09/2026",
				"1.ª parte",
				"Contenção: Parcial",
				"Evitámos amontoar à volta da bola: Sim",
				"Boa reação à perda",
			]),
		);
	});

	it("lists the material typed by hand too, and says when there is none", () => {
		const sheet = testSheet();
		materialsSheet(sheet, dossier());
		expect(sheet.written).toContain("Apito");
		const empty = testSheet();
		materialsSheet(empty, dossier({ sessions: [] }));
		expect(empty.written).toContain("Sem registos.");
	});
});
