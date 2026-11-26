import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AthleteDetail } from "@/api/athletes";
import { AthleteDocumentsDialog } from "./AthleteDocumentsDialog";

const mocks = vi.hoisted(() => ({
	fetchParentById: vi.fn(),
	downloadFilesZip: vi.fn(),
	fetchDocumentBytes: vi.fn(),
	fillModelo2: vi.fn(),
	fillExameMedico: vi.fn(),
	printModelo2: vi.fn(),
	printExameMedico: vi.fn(),
}));
vi.mock("@/api/parents", () => ({ fetchParentById: mocks.fetchParentById }));
vi.mock("@/utils/documentDownload", () => ({
	downloadFilesZip: mocks.downloadFilesZip,
	fetchDocumentBytes: mocks.fetchDocumentBytes,
}));
vi.mock("@/utils/fillModelo2", () => ({
	fillModelo2: mocks.fillModelo2,
	printModelo2: mocks.printModelo2,
}));
vi.mock("@/utils/fillExameMedico", () => ({
	fillExameMedico: mocks.fillExameMedico,
	printExameMedico: mocks.printExameMedico,
}));

const athlete = {
	name: "Ana Silva",
	photoUrl: "https://files/foto.jpg",
	parent: { id: "p1" },
	documents: [
		{ docType: "PHOTO", fileName: "foto.jpg", downloadUrl: "https://files/foto.jpg" },
		{ docType: "CITIZEN_CARD", fileName: "cc.pdf", downloadUrl: "https://files/cc.pdf" },
	],
} as unknown as AthleteDetail;

const bytes = new Uint8Array([1]);

beforeEach(() => {
	mocks.fetchParentById.mockResolvedValue({
		documents: [
			{ docType: "CITIZEN_CARD", fileName: "pai.png", downloadUrl: "https://files/pai.png" },
		],
	});
	mocks.fetchDocumentBytes.mockResolvedValue(bytes);
	mocks.fillModelo2.mockResolvedValue(bytes);
	mocks.fillExameMedico.mockResolvedValue(bytes);
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const modelo2 = {} as never;
const exameMedico = {} as never;

describe("AthleteDocumentsDialog", () => {
	it("prints a filled form on its own", async () => {
		render(
			<AthleteDocumentsDialog
				athlete={athlete}
				modelo2={modelo2}
				exameMedico={exameMedico}
				onClose={vi.fn()}
			/>,
		);

		await userEvent.click(await screen.findByRole("button", { name: "Imprimir Exame médico" }));
		expect(mocks.printExameMedico).toHaveBeenCalledWith(exameMedico);
		await userEvent.click(screen.getByRole("button", { name: "Imprimir Modelo 2" }));
		expect(mocks.printModelo2).toHaveBeenCalledWith(modelo2);
		// Stored files are only downloaded.
		expect(screen.queryByRole("button", { name: "Imprimir Foto" })).toBeNull();
	});

	it("zips everything that applies and exists", async () => {
		render(
			<AthleteDocumentsDialog
				athlete={athlete}
				modelo2={modelo2}
				exameMedico={exameMedico}
				onClose={vi.fn()}
			/>,
		);

		await userEvent.click(await screen.findByRole("button", { name: "Descarregar ZIP" }));

		await waitFor(() => expect(mocks.downloadFilesZip).toHaveBeenCalledTimes(1));
		const [files, zipName] = mocks.downloadFilesZip.mock.calls[0];
		expect(Object.keys(files).sort()).toEqual([
			"cc_Ana_Silva.pdf",
			"cc_encarregado_Ana_Silva.png",
			"exame_medico_Ana_Silva.pdf",
			"foto_Ana_Silva.jpg",
			"modelo2_Ana_Silva.pdf",
		]);
		expect(zipName).toBe("documentos_Ana_Silva.zip");
	});

	it("leaves out what is unticked", async () => {
		render(
			<AthleteDocumentsDialog
				athlete={athlete}
				modelo2={null}
				exameMedico={null}
				onClose={vi.fn()}
			/>,
		);
		await userEvent.click(await screen.findByLabelText("Foto"));

		await userEvent.click(screen.getByRole("button", { name: "Descarregar ZIP" }));

		await waitFor(() => expect(mocks.downloadFilesZip).toHaveBeenCalledTimes(1));
		expect(Object.keys(mocks.downloadFilesZip.mock.calls[0][0]).sort()).toEqual([
			"cc_Ana_Silva.pdf",
			"cc_encarregado_Ana_Silva.png",
		]);
	});

	it("offers no Modelo 2 or exame médico when they do not apply, and marks missing documents", async () => {
		mocks.fetchParentById.mockResolvedValue({ documents: [] });
		render(
			<AthleteDocumentsDialog
				athlete={athlete}
				modelo2={null}
				exameMedico={null}
				onClose={vi.fn()}
			/>,
		);

		const parentCc = await screen.findByLabelText(/do encarregado de educação/);

		expect(parentCc).toBeDisabled();
		expect(screen.getByText("sem documento")).toBeInTheDocument();
		expect(screen.queryByLabelText("Modelo 2")).toBeNull();
		expect(screen.queryByLabelText("Exame médico")).toBeNull();
	});
});
