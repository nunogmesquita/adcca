import { describe, expect, it } from "vitest";
import { testMove, testPlaybook } from "../playbook/testPlaybook";
import { drawDiagram } from "./diagramPdf";
import { benchFrame, benchSheet, playbookSheet } from "./playbookSheets";
import { testSheet } from "./testSheet";

const names = new Map([
	["ORGANIZACAO_OFENSIVA", "Organização ofensiva"],
	["PROGRESSAO", "Progressão"],
]);

describe("playbookSheets", () => {
	it("prints the cover with the índice, each chapter and a page per move", () => {
		const sheet = testSheet(true);
		const playbook = testPlaybook();
		playbook.chapters[1]!.moves[0] = testMove({ principles: ["PROGRESSAO"] });
		playbookSheet(sheet, { playbook, names, images: new Map() });
		// Cover, chapter 1, chapter 2 and its two moves.
		expect(sheet.pages).toBe(5);
		expect(sheet.written).toContain("Índice");
		expect(sheet.written).toContain("[crest]");
		// Chapter 2 opens on page 3, its first move is on page 4.
		expect(sheet.written).toContain("3");
		expect(sheet.written).toContain("p. 4");
		expect(sheet.written).toContain("2.1 Jogo direto no pivô");
		expect(sheet.written).toContain("Organização ofensiva. GR+3x1. 2 passos");
		expect(sheet.written).toContain("Progressão");
		expect(sheet.written).toContain("Passe longo");
		expect(sheet.written.at(-1)).toBe("ADCCA, Iniciados A, época 2026/2027");
	});

	it("keeps a move of twelve steps on one page, all of them numbered", () => {
		const sheet = testSheet(true);
		const playbook = testPlaybook();
		const frames = Array.from({ length: 12 }, (_, i) => ({
			view: "FULL" as const,
			note: `Nota do passo ${i + 1}`,
			items: [],
		}));
		playbook.chapters[1]!.moves[0] = testMove({ frames });
		playbookSheet(sheet, { playbook, names, images: new Map() });
		expect(sheet.pages).toBe(5);
		for (let i = 1; i <= 12; i++) expect(sheet.written).toContain(`Nota do passo ${i}`);
		expect(sheet.written).toContain("12.");
		expect(sheet.written).toContain("GR procura o pivô");
	});

	it("prints one chapter alone, with no cover", () => {
		const sheet = testSheet(true);
		playbookSheet(sheet, {
			playbook: testPlaybook(),
			names,
			images: new Map(),
			chapterId: "saida",
		});
		expect(sheet.pages).toBe(3);
		expect(sheet.written).not.toContain("Índice");
	});

	it("puts four moves on a bench page and shows the step that moves", () => {
		const sheet = testSheet(true);
		const move = testMove({
			frames: [
				{ view: "FULL", note: null, items: [] },
				{
					view: "FULL",
					note: null,
					items: [{ kind: "ARROW", x: 1, y: 1, toX: 9, toY: 1, style: "PASS" }],
				},
			],
		});
		expect(benchFrame(move)).toBe(move.frames[1]);
		const entries = Array.from({ length: 5 }, (_, i) => ({
			move: { ...move, id: `m${i}`, title: `Jogada ${i + 1}` },
			chapter: "Bolas paradas ofensivas",
			note: i === 0 ? "Sinal: mão na cabeça" : null,
		}));
		benchSheet(sheet, {
			team: "Iniciados A",
			season: "2026/2027",
			game: "CD Vale Verde (fora)",
			opponentNote: "Pressionam alto.",
			entries,
			perPage: 4,
			images: new Map(),
		});
		expect(sheet.pages).toBe(2);
		expect(sheet.written).toContain("Sinal: mão na cabeça");
		expect(sheet.written).toContain("Pressionam alto.");
		expect(sheet.written).toContain("Jogada 5");
	});

	it("draws a step from the shared shapes, inside its box", () => {
		const sheet = testSheet(true);
		const height = drawDiagram(sheet, testMove().frames[0]!, 10, 10, 84);
		expect(height).toBeCloseTo(44);
		expect(sheet.shapes).toBeGreaterThan(5);
	});
});
