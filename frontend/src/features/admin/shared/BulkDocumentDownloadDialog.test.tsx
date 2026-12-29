import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BulkDocumentDownloadDialog } from "./BulkDocumentDownloadDialog";

const files = vi.hoisted(() => ({ downloadDocumentsZip: vi.fn() }));
vi.mock("@/utils/documentDownload", () => files);

const PEOPLE = [
	{ id: "1", name: "Ana Sá" },
	{ id: "2", name: "Bruno" },
];
const doc = (docType: string, downloadUrl: string, fileName: string) => ({
	docType,
	downloadUrl,
	fileName,
});
const fetchById = vi.fn();

function open(props: Partial<ComponentProps<typeof BulkDocumentDownloadDialog>> = {}) {
	const onClose = vi.fn();
	render(
		<BulkDocumentDownloadDialog
			document="Fotos"
			entity="Atletas"
			people={PEOPLE}
			docType="PHOTO"
			fetchById={fetchById}
			filePrefix="foto"
			zipName="fotos.zip"
			onClose={onClose}
			{...props}
		/>,
	);
	return onClose;
}

const zipSelection = async () => {
	const button = await screen.findByRole("button", { name: "ZIP seleção" });
	await waitFor(() => expect(button).toBeEnabled());
	await userEvent.click(button);
};

beforeEach(() => {
	fetchById.mockImplementation(async (id: string) => ({
		photoUrl: `https://s3/${id}`,
		documents: [doc("PHOTO", `https://s3/${id}.jpg`, `${id}.jpg`)],
	}));
	files.downloadDocumentsZip.mockResolvedValue({ downloaded: 2, skipped: 0 });
});

afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

describe("BulkDocumentDownloadDialog", () => {
	it("downloads everyone's file under their name and closes", async () => {
		const onClose = open();
		expect(screen.getByText("Fotos — Atletas")).toBeInTheDocument();
		await zipSelection();
		await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
		expect(files.downloadDocumentsZip).toHaveBeenCalledWith(
			[
				{ url: "https://s3/1", filename: "foto_Ana_Sa.jpg" },
				{ url: "https://s3/2", filename: "foto_Bruno.jpg" },
			],
			"fotos.zip",
		);
	});

	it("takes any other document from the person's list", async () => {
		fetchById.mockResolvedValue({
			photoUrl: "https://s3/photo",
			documents: [doc("CITIZEN_CARD", "https://s3/cc", "cartao")],
		});
		open({ people: PEOPLE.slice(0, 1), docType: "CITIZEN_CARD", filePrefix: "cc" });
		const button = screen.getByRole("button", { name: "Descarregar" });
		await waitFor(() => expect(button).toBeEnabled());
		await userEvent.click(button);
		expect(files.downloadDocumentsZip).toHaveBeenCalledWith(
			[{ url: "https://s3/cc", filename: "cc_Ana_Sa.pdf" }],
			"fotos.zip",
		);
	});

	it("marks who has no document, and stays open to say how many were left out", async () => {
		fetchById.mockImplementation(async (id: string) => ({
			photoUrl: id === "1" ? "https://s3/1" : null,
			documents: [],
		}));
		files.downloadDocumentsZip.mockResolvedValue({ downloaded: 1, skipped: 1 });
		const onClose = open();
		const note = await screen.findByText("sem documento");
		expect(screen.getByText("Bruno").closest("label")).toContainElement(note);
		await zipSelection();
		expect(await screen.findByText(/1 documento\(s\) em falta/)).toBeInTheDocument();
		expect(onClose).not.toHaveBeenCalled();
	});

	it("downloads one section with its own button", async () => {
		open({
			groups: [
				{ key: "f", label: "Futsal (1)", items: PEOPLE.slice(0, 1), zipName: "futsal.zip" },
				{ key: "a", label: "Andebol (1)", items: PEOPLE.slice(1), zipName: "andebol.zip" },
			],
		});
		const [futsal] = screen.getAllByRole("button", { name: "ZIP" });
		await waitFor(() => expect(futsal).toBeEnabled());
		await userEvent.click(futsal as HTMLElement);
		const [entries, zipName] = files.downloadDocumentsZip.mock.calls[0] as [unknown[], string];
		expect([entries.length, zipName]).toEqual([1, "futsal.zip"]);
	});

	it("says so when the documents can't be read, instead of waiting forever", async () => {
		fetchById.mockRejectedValue(new Error("offline"));
		open();
		expect(await screen.findByRole("alert")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "ZIP seleção" })).toBeDisabled();
	});

	it("closes on Fechar", async () => {
		const onClose = open();
		await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
		expect(onClose).toHaveBeenCalledTimes(1);
	});
});
