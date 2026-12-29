import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CertificationPage } from "./CertificationPage";
import { certification, savedFile } from "./testData";

const api = vi.hoisted(() => ({
	fetchCertification: vi.fn(),
	saveCertificationFile: vi.fn(),
	deleteCertificationFile: vi.fn(),
}));
const seasons = vi.hoisted(() => ({ fetchSeasons: vi.fn() }));
const pdfs = vi.hoisted(() => ({
	dossierPdf: vi.fn(),
	injuryRegisterPdf: vi.fn(),
	weekMapPdf: vi.fn(),
}));
const output = vi.hoisted(() => ({ downloadBlob: vi.fn() }));
vi.mock("@/api/certification", () => api);
vi.mock("@/api/seasons", () => seasons);
vi.mock("./print/certificationPdfs", () => pdfs);
vi.mock("@/utils/pdfUtils", async (original) => ({
	...(await original<typeof import("@/utils/pdfUtils")>()),
	...output,
}));

const file = new File(["x"], "ficheiro.pdf", { type: "application/pdf" });

beforeEach(() => {
	vi.resetAllMocks();
	api.fetchCertification.mockResolvedValue(certification());
	api.saveCertificationFile.mockResolvedValue(undefined);
	api.deleteCertificationFile.mockResolvedValue(undefined);
	seasons.fetchSeasons.mockResolvedValue([{ name: "2026/2027" }, { name: "2025/2026" }]);
	pdfs.dossierPdf.mockResolvedValue(file);
	pdfs.injuryRegisterPdf.mockResolvedValue(file);
	pdfs.weekMapPdf.mockResolvedValue(file);
});
afterEach(cleanup);

const open = () =>
	render(
		<MemoryRouter>
			<CertificationPage />
		</MemoryRouter>,
	);
const panel = async (name: string) => within(await screen.findByRole("region", { name }));

describe("CertificationPage", () => {
	it("says what each team's dossier still misses", async () => {
		open();
		const teams = await panel("Dossiers de treino");
		expect(teams.getByText("1 parte por completar")).toBeTruthy();
		await userEvent.click(teams.getByRole("button", { name: /Iniciados A/ }));
		expect(teams.getByText("3 de 5")).toBeTruthy();
		expect(teams.getAllByText("Preenchido")).toHaveLength(2);
	});

	it("draws a dossier for the period chosen, then saves it", async () => {
		open();
		const teams = await panel("Dossiers de treino");
		await userEvent.click(teams.getByRole("button", { name: /Iniciados A.*atletas/ }));
		await userEvent.click(teams.getByRole("button", { name: "Criar o dossier de Iniciados A" }));
		const dialog = within(screen.getByRole("dialog"));
		await userEvent.click(dialog.getByRole("button", { name: "Descarregar para rever" }));
		await waitFor(() => expect(output.downloadBlob).toHaveBeenCalledWith(file, "ficheiro.pdf"));
		expect(pdfs.dossierPdf).toHaveBeenCalledWith(
			"t1",
			expect.objectContaining({ from: "2026-08-01", diagrams: true }),
		);
		expect(api.saveCertificationFile).not.toHaveBeenCalled();

		await userEvent.click(dialog.getByRole("button", { name: "Guardar versão final" }));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.saveCertificationFile).toHaveBeenCalledWith({ file: "DOSSIER", teamId: "t1" }, file);
		expect(api.fetchCertification).toHaveBeenCalledTimes(2);
	});

	it("asks before replacing a saved file", async () => {
		api.fetchCertification.mockResolvedValue(
			certification({ injuryRegister: savedFile("registo") }),
		);
		open();
		const injuries = await panel("Registo de lesões");
		expect(injuries.getByText("Guardado em 20/12/2026")).toBeTruthy();
		await userEvent.click(injuries.getByRole("button", { name: "Gerar de novo" }));
		expect(api.saveCertificationFile).not.toHaveBeenCalled();
		await userEvent.click(screen.getByRole("button", { name: "Substituir" }));
		await waitFor(() =>
			expect(api.saveCertificationFile).toHaveBeenCalledWith(
				{ file: "INJURIES", season: "2026/2027" },
				file,
			),
		);
	});

	it("says when the completed map is older than the map", async () => {
		api.fetchCertification.mockResolvedValue(
			certification({ weekMap: savedFile("mapa"), completedWeekMap: savedFile("preenchido") }),
		);
		open();
		const map = await panel("Mapa semanal de treinos");
		expect(map.getByText("Por concluir")).toBeTruthy();
		expect(map.getByText(/O mapa foi gerado depois desta versão/)).toBeTruthy();
	});

	it("shows why a file could not be made", async () => {
		pdfs.injuryRegisterPdf.mockRejectedValue(new Error("Sem ligação"));
		open();
		const injuries = await panel("Registo de lesões");
		await userEvent.click(injuries.getByRole("button", { name: "Guardar versão final" }));
		expect(await injuries.findByText("Sem ligação")).toBeTruthy();
	});

	it("loads another season", async () => {
		open();
		await userEvent.selectOptions(await screen.findByRole("combobox"), "2025/2026");
		await waitFor(() => expect(api.fetchCertification).toHaveBeenLastCalledWith("2025/2026"));
	});
});
