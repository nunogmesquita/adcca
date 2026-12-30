import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	confirmPublicUpload,
	deletePublicDocument,
	fetchPublicDocumentUrl,
	requestPublicUploadUrl,
	uploadFileToS3,
} from "@/api/documents";
import { StepUploads } from "./StepUploads";

vi.mock("@/api/documents", () => ({
	grantedEntityIds: () => ["ath-1"],
	requestPublicUploadUrl: vi.fn(),
	uploadFileToS3: vi.fn(),
	confirmPublicUpload: vi.fn(),
	deletePublicDocument: vi.fn(),
	fetchPublicDocumentUrl: vi.fn(),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const result = {
	submissionId: "s1",
	athleteId: "ath-1",
	parentId: "par-1",
	enrollmentCount: 1,
	athleteName: "Tomás Silva",
	enrollments: [],
	whatsappLinks: [],
	calendarLinks: [],
	uploadToken: "grant",
};

function show(existingDocuments = []) {
	render(
		<MemoryRouter>
			<StepUploads
				athlete={{ name: "Tomás Silva", gender: "M" }}
				result={result}
				onConclude={vi.fn()}
				existingDocuments={existingDocuments}
			/>
		</MemoryRouter>,
	);
}

const row = (name: RegExp) =>
	screen.getAllByRole("listitem").find((li) => within(li).queryByText(name)) as HTMLElement;

describe("StepUploads", () => {
	it("offers only the slots the grant covers", () => {
		show();

		expect(screen.getByText("Fotografia do Tomás Silva")).toBeInTheDocument();
		expect(
			screen.getByText("Documento de identificação do Tomás Silva (frente e verso)"),
		).toBeInTheDocument();
		expect(screen.queryByText(/Encarregado/)).not.toBeInTheDocument();
	});

	it("sends a card through the shared upload dialog and shows its name", async () => {
		vi.mocked(requestPublicUploadUrl).mockResolvedValue({
			documentId: "d1",
			uploadUrl: "https://s3/put",
			expiresInSeconds: 900,
		});
		vi.mocked(uploadFileToS3).mockResolvedValue(undefined);
		vi.mocked(confirmPublicUpload).mockResolvedValue(undefined as never);
		show();

		await userEvent.click(
			within(row(/^Documento de identificação/)).getByRole("button", { name: "Enviar" }),
		);
		const dialog = screen.getByRole("dialog");
		await userEvent.upload(
			within(dialog).getByLabelText("Ficheiro"),
			new File(["x"], "cc.pdf", { type: "application/pdf" }),
		);
		await userEvent.click(within(dialog).getByRole("button", { name: "Enviar" }));

		await waitFor(() => expect(screen.getByText("cc.pdf")).toBeInTheDocument());
		expect(requestPublicUploadUrl).toHaveBeenCalledWith(
			expect.objectContaining({ entityId: "ath-1", docType: "CITIZEN_CARD", fileName: "cc.pdf" }),
			"grant",
		);
		expect(confirmPublicUpload).toHaveBeenCalledWith("d1", "grant");
	});

	it("removes a document already sent", async () => {
		vi.mocked(deletePublicDocument).mockResolvedValue(undefined);
		show([{ id: "p1", entityType: "ATHLETE", docType: "PHOTO", fileName: "eu.jpg" }] as never);

		await userEvent.click(within(row(/^Fotografia/)).getByRole("button", { name: "Eliminar" }));

		await waitFor(() => expect(deletePublicDocument).toHaveBeenCalledWith("p1", "grant"));
		expect(screen.queryByText("eu.jpg")).not.toBeInTheDocument();
	});

	it("opens a document already sent, so the parent can see it before replacing it", async () => {
		vi.mocked(fetchPublicDocumentUrl).mockResolvedValue("https://s3/eu.jpg?sig");
		const tab = { location: { href: "" }, close: vi.fn() };
		const open = vi.spyOn(window, "open").mockReturnValue(tab as never);
		show([{ id: "p1", entityType: "ATHLETE", docType: "PHOTO", fileName: "eu.jpg" }] as never);

		await userEvent.click(within(row(/^Fotografia/)).getByRole("button", { name: "Descarregar" }));

		await waitFor(() => expect(tab.location.href).toBe("https://s3/eu.jpg?sig"));
		expect(fetchPublicDocumentUrl).toHaveBeenCalledWith("p1", "grant");
		expect(
			within(row(/^Documento de identificação do/)).queryByRole("button", { name: "Descarregar" }),
		).toBeNull();
		open.mockRestore();
	});

	it("lists the documents without bullets", () => {
		show();
		expect(screen.getAllByRole("listitem")[0]?.parentElement?.tagName).toBe("UL");
	});
});
