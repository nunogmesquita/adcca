import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BulkDocumentDownloadDialog } from "./BulkDocumentDownloadDialog";

const mockDownloadDocumentsZip = vi.fn().mockResolvedValue({ downloaded: 2, skipped: 0 });
vi.mock("@/utils/documentDownload", () => ({
	downloadDocumentsZip: (...args: unknown[]) => mockDownloadDocumentsZip(...args),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const ENTITIES = [
	{ id: "1", name: "Ana" },
	{ id: "2", name: "Bruno" },
];

function makeFetchUrl(map: Record<string, { url: string; fileName: string } | undefined>) {
	return vi.fn(async (id: string) => map[id] ?? { url: null, fileName: null });
}

describe("BulkDocumentDownloadDialog", () => {
	it("renders title, subtitle and entity names", async () => {
		render(
			<BulkDocumentDownloadDialog
				title="Fotos — Atletas"
				subtitle="Selecione os atletas"
				entities={ENTITIES}
				fetchDocumentUrl={makeFetchUrl({
					"1": { url: "https://s3/1.jpg", fileName: "1.jpg" },
					"2": { url: "https://s3/2.jpg", fileName: "2.jpg" },
				})}
				buildFilename={(e) => `${e.name}.jpg`}
				defaultZipName="fotos.zip"
				onClose={vi.fn()}
			/>,
		);
		expect(screen.getByText("Fotos — Atletas")).toBeInTheDocument();
		expect(screen.getByText("Ana")).toBeInTheDocument();
		expect(screen.getByText("Bruno")).toBeInTheDocument();
	});

	it("starts with all entities selected", async () => {
		render(
			<BulkDocumentDownloadDialog
				title="t"
				subtitle="s"
				entities={ENTITIES}
				fetchDocumentUrl={makeFetchUrl({
					"1": { url: "u1", fileName: "1.jpg" },
					"2": { url: "u2", fileName: "2.jpg" },
				})}
				buildFilename={(e) => `${e.name}.jpg`}
				defaultZipName="fotos.zip"
				onClose={vi.fn()}
			/>,
		);
		expect(screen.getByRole("checkbox", { name: /Selecionar todos/ })).toBeChecked();
	});

	it("marks entities without a document as 'sem documento'", async () => {
		render(
			<BulkDocumentDownloadDialog
				title="t"
				subtitle="s"
				entities={ENTITIES}
				fetchDocumentUrl={makeFetchUrl({ "1": { url: "u1", fileName: "1.jpg" } })}
				buildFilename={(e) => `${e.name}.jpg`}
				defaultZipName="fotos.zip"
				onClose={vi.fn()}
			/>,
		);
		await waitFor(() => expect(screen.getByText("sem documento")).toBeInTheDocument());
		// Ana has a doc, Bruno does not
		const bruno = screen.getByText("Bruno").closest("label");
		expect(bruno).toContainElement(screen.getByText("sem documento"));
	});

	it("downloads selection and closes dialog when nothing skipped", async () => {
		const onClose = vi.fn();
		const user = userEvent.setup();
		render(
			<BulkDocumentDownloadDialog
				title="t"
				subtitle="s"
				entities={ENTITIES}
				fetchDocumentUrl={makeFetchUrl({
					"1": { url: "u1", fileName: "1.jpg" },
					"2": { url: "u2", fileName: "2.jpg" },
				})}
				buildFilename={(e) => `${e.name}.jpg`}
				defaultZipName="fotos.zip"
				onClose={onClose}
			/>,
		);
		await waitFor(() => expect(screen.getByRole("button", { name: "ZIP seleção" })).toBeEnabled());
		await userEvent.click(screen.getByRole("button", { name: "ZIP seleção" }));
		await waitFor(() => expect(mockDownloadDocumentsZip).toHaveBeenCalledTimes(1));
		const [entries, zipName] = mockDownloadDocumentsZip.mock.calls[0] as [
			{ url: string; filename: string }[],
			string,
		];
		expect(entries).toHaveLength(2);
		expect(zipName).toBe("fotos.zip");
		await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
		void user;
	});

	it("shows skipped message and does not close when documents are missing", async () => {
		mockDownloadDocumentsZip.mockResolvedValueOnce({ downloaded: 1, skipped: 1 });
		const onClose = vi.fn();
		const user = userEvent.setup();
		render(
			<BulkDocumentDownloadDialog
				title="t"
				subtitle="s"
				entities={ENTITIES}
				fetchDocumentUrl={makeFetchUrl({ "1": { url: "u1", fileName: "1.jpg" } })}
				buildFilename={(e) => `${e.name}.jpg`}
				defaultZipName="fotos.zip"
				onClose={onClose}
			/>,
		);
		await waitFor(() => expect(screen.getByRole("button", { name: "ZIP seleção" })).toBeEnabled());
		await user.click(screen.getByRole("button", { name: "ZIP seleção" }));
		await waitFor(() => expect(screen.getByText(/documento\(s\) em falta/)).toBeInTheDocument());
		expect(onClose).not.toHaveBeenCalled();
	});

	it("downloads a single-entity group via the group ZIP button", async () => {
		const user = userEvent.setup();
		render(
			<BulkDocumentDownloadDialog
				title="t"
				subtitle="s"
				entities={ENTITIES}
				fetchDocumentUrl={makeFetchUrl({
					"1": { url: "u1", fileName: "1.jpg" },
					"2": { url: "u2", fileName: "2.jpg" },
				})}
				buildFilename={(e) => `${e.name}.jpg`}
				defaultZipName="fotos.zip"
				groups={[
					{ key: "futsal", label: "Futsal (1)", athleteIds: ["1"], zipName: "futsal.zip" },
					{ key: "andebol", label: "Andebol (1)", athleteIds: ["2"], zipName: "andebol.zip" },
				]}
				onClose={vi.fn()}
			/>,
		);
		await waitFor(() => expect(screen.getAllByRole("button", { name: "ZIP" })).toHaveLength(2));
		await user.click(screen.getAllByRole("button", { name: "ZIP" })[0]);
		await waitFor(() => expect(mockDownloadDocumentsZip).toHaveBeenCalledTimes(1));
		const [entries, zipName] = mockDownloadDocumentsZip.mock.calls[0] as [
			{ filename: string }[],
			string,
		];
		expect(entries).toHaveLength(1);
		expect(zipName).toBe("futsal.zip");
	});

	it("closes the dialog when Fechar is clicked", async () => {
		const onClose = vi.fn();
		const user = userEvent.setup();
		render(
			<BulkDocumentDownloadDialog
				title="t"
				subtitle="s"
				entities={ENTITIES}
				fetchDocumentUrl={makeFetchUrl({
					"1": { url: "u1", fileName: "1.jpg" },
					"2": { url: "u2", fileName: "2.jpg" },
				})}
				buildFilename={(e) => `${e.name}.jpg`}
				defaultZipName="fotos.zip"
				onClose={onClose}
			/>,
		);
		await user.click(screen.getByRole("button", { name: "Fechar" }));
		expect(onClose).toHaveBeenCalledTimes(1);
	});
});
