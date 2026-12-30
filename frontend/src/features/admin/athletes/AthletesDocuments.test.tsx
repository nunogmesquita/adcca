import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AthletesPage } from "./AthletesPage";

const mocks = vi.hoisted(() => ({
	fetchAthletes: vi.fn(),
	fetchAthleteById: vi.fn(),
	modelo2: { print: vi.fn(), download: vi.fn() },
	exameMedico: { print: vi.fn(), download: vi.fn() },
	downloadDocumentsZip: vi.fn(),
}));
vi.mock("@/api/athletes", () => ({
	fetchAthletes: mocks.fetchAthletes,
	fetchAthleteById: mocks.fetchAthleteById,
}));
vi.mock("@/api/seasons", () => ({
	fetchSeasons: vi.fn(async () => [{ id: "s-1", name: "2026/2027", active: true }]),
}));
vi.mock("@/utils/fillModelo2", () => ({ modelo2Form: mocks.modelo2 }));
vi.mock("@/utils/fillExameMedico", () => ({
	exameMedicoForm: mocks.exameMedico,
	isEligibleForExameMedico: (birthDate: string) => birthDate < "2021",
}));
vi.mock("@/utils/documentDownload", () => ({ downloadDocumentsZip: mocks.downloadDocumentsZip }));

const athlete = (id: string, name: string, sport: string, more: object = {}) => ({
	id,
	name,
	birthDate: "2015-01-01",
	gender: "M",
	parentName: "Parent",
	parentEmail: "parent@email.com",
	enrollmentCount: 1,
	siblingCount: 0,
	futsalLevel: null,
	activeSports: [sport],
	...more,
});
const PETIZ = athlete("a1", "Rui Petiz", "Futsal", { futsalLevel: "Petizes" });
const INICIADO = athlete("a2", "Ivo Iniciado", "Futsal", { futsalLevel: "Iniciados" });
const NO_LEVEL = athlete("a3", "Nuno Novo", "Futsal");
const VOLEI = athlete("a4", "Vera Volei", "Voleibol");
const CHESS = athlete("a5", "Xana Xadrez", "Xadrez");
const TOO_YOUNG = athlete("a6", "Zé Pequeno", "Futsal", { birthDate: "2022-01-01" });

async function open(athletes: object[], item?: string) {
	mocks.fetchAthletes.mockResolvedValue(athletes);
	render(<AthletesPage />, { wrapper: MemoryRouter });
	await waitFor(() => expect(screen.getAllByText(/^(Rui|Ivo|Nuno|Vera|Xana|Zé) /)).not.toEqual([]));
	await userEvent.click(screen.getByRole("button", { name: /Documentos/ }));
	if (item) await userEvent.click(screen.getByText(item));
}

/** What the open Documentos menu offers, such as "Modelo 2 Futsal(3)". */
const menu = () =>
	screen
		.getAllByRole("button", { name: /\(\d+\)$/ })
		.map((button) => button.textContent?.replace(/\s+/g, " "));

/** The names of the dialog's sections, in order. */
const sections = () =>
	screen
		.getAllByRole("checkbox")
		.map((box) => box.closest("label")?.textContent ?? "")
		.filter((text) => /^(?!Selecionar).*\(\d+\)$/.test(text));

beforeEach(() => {
	mocks.fetchAthleteById.mockImplementation(async (id: string) => ({
		id,
		name: id === "a1" ? "Rui Petiz" : "Outro",
		birthDate: "2015-01-01",
		photoUrl: id === "a1" ? "https://s3/a1.jpg" : null,
		documents: [{ docType: "CITIZEN_CARD", downloadUrl: "https://s3/cc", fileName: "cc.jpg" }],
		parent: { name: "Ana" },
	}));
	for (const form of [mocks.modelo2, mocks.exameMedico]) form.print.mockResolvedValue(undefined);
	mocks.downloadDocumentsZip.mockResolvedValue({ downloaded: 1, skipped: 0 });
});

afterEach(() => {
	cleanup();
	vi.resetAllMocks();
	sessionStorage.clear();
});

describe("the Documentos menu of Atletas", () => {
	it("counts who each document is for", async () => {
		await open([PETIZ, INICIADO, VOLEI, CHESS, TOO_YOUNG]);
		expect(menu()).toEqual([
			"Modelo 2 Futsal(3)",
			"Exame médico(3)",
			"Fotos(5)",
			"Documento de identificação(5)",
		]);
	});

	it("leaves out a form that is for nobody on the list", async () => {
		await open([CHESS]);
		expect(menu()).toEqual(["Fotos(1)", "Documento de identificação(1)"]);
	});

	it("follows the page's filters", async () => {
		await open([PETIZ, VOLEI]);
		await userEvent.selectOptions(screen.getByRole("combobox", { name: "Modalidade" }), "Voleibol");
		expect(menu()).toEqual(["Exame médico(1)", "Fotos(1)", "Documento de identificação(1)"]);
	});
});

describe("Modelo 2 Futsal", () => {
	it("splits the athletes by escalão, youngest first", async () => {
		await open([INICIADO, PETIZ, NO_LEVEL, VOLEI], "Modelo 2 Futsal");
		expect(screen.getByText("Modelo 2 — Atletas Futsal")).toBeInTheDocument();
		expect(sections()).toEqual(["Sem escalão (1)", "Petizes (1)", "Iniciados (1)"]);
	});

	it("prints each athlete's escalão", async () => {
		await open([PETIZ], "Modelo 2 Futsal");
		await userEvent.click(screen.getByRole("button", { name: "Imprimir seleção" }));
		await waitFor(() =>
			expect(mocks.modelo2.print).toHaveBeenCalledWith([
				expect.objectContaining({ athleteName: "Rui Petiz", level: "Petizes" }),
			]),
		);
	});
});

describe("Exame médico", () => {
	it("splits the athletes by sport, and prints the escalão only for Futsal", async () => {
		await open([PETIZ, VOLEI], "Exame médico");
		expect(sections()).toEqual(["Futsal (1)", "Voleibol (1)"]);
		await userEvent.click(screen.getByRole("button", { name: "Imprimir seleção" }));
		await waitFor(() =>
			expect(mocks.exameMedico.print).toHaveBeenCalledWith([
				expect.objectContaining({ sport: "Futsal", level: "Petizes" }),
				expect.objectContaining({ sport: "Voleibol", level: null }),
			]),
		);
	});
});

describe("Fotos and Documento de identificação", () => {
	it("splits the photos by sport and marks who has none", async () => {
		await open([PETIZ, VOLEI], "Fotos");
		expect(sections()).toEqual(["Futsal (1)", "Voleibol (1)"]);
		expect(await screen.findAllByText("sem documento")).toHaveLength(1);
	});

	it("downloads the identity documents", async () => {
		await open([PETIZ], "Documento de identificação");
		const download = screen.getByRole("button", { name: "Descarregar" });
		await waitFor(() => expect(download).toBeEnabled());
		await userEvent.click(download);
		expect(mocks.downloadDocumentsZip).toHaveBeenCalledWith(
			[{ url: "https://s3/cc", filename: "cc_Rui_Petiz.jpg" }],
			"cc_atletas.zip",
		);
	});
});
