import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { confirmUpload, deleteDocument, requestUploadUrl, uploadFileToS3 } from "@/api/documents";
import { todayIso } from "@/utils/dateUtils";
import { DocumentUpload } from "./DocumentUpload";

vi.mock("@/api/documents", () => ({
	requestUploadUrl: vi.fn(),
	uploadFileToS3: vi.fn(),
	confirmUpload: vi.fn(),
	deleteDocument: vi.fn(),
}));

vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2026/2027", endDate: "2027-07-31", loading: false }),
}));

const mockRequestUploadUrl = requestUploadUrl as ReturnType<typeof vi.fn>;
const mockUploadFileToS3 = uploadFileToS3 as ReturnType<typeof vi.fn>;
const mockConfirmUpload = confirmUpload as ReturnType<typeof vi.fn>;
const mockDeleteDocument = deleteDocument as ReturnType<typeof vi.fn>;

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

/** Opens the upload dialog from the row and picks the file in it. */
async function pick(file: File) {
	await userEvent.click(screen.getByRole("button", { name: "Enviar" }));
	const dialog = screen.getByRole("dialog");
	await userEvent.upload(within(dialog).getByLabelText("Ficheiro"), file);
	return dialog;
}

/** Picks a file and sends it. */
async function sendFile(file: File) {
	const dialog = await pick(file);
	await userEvent.click(within(dialog).getByRole("button", { name: "Enviar" }));
}

describe("DocumentUpload", () => {
	const defaultProps = {
		entityType: "ATHLETE" as const,
		entityId: "123",
		docType: "CITIZEN_CARD" as const,
		label: "Cartão de Cidadão",
	};

	it("should render empty upload area when no current document", () => {
		render(<DocumentUpload {...defaultProps} />);

		expect(screen.getByText("Cartão de Cidadão")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Enviar" })).toBeInTheDocument();
	});

	it("should render current document with download link", () => {
		const doc = {
			id: "doc-1",
			entityType: "ATHLETE",
			entityId: "123",
			docType: "CITIZEN_CARD",
			fileName: "cc.pdf",
			contentType: "application/pdf",
			fileSize: 1024,
			downloadUrl: "https://s3.example.com/cc.pdf",
			uploadedAt: "2024-01-15T10:00:00Z",
		};

		render(<DocumentUpload {...defaultProps} currentDocument={doc} />);

		expect(screen.getByText(/cc\.pdf/)).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Descarregar" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Substituir" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Eliminar" })).toBeInTheDocument();
	});

	it("should render image preview for image documents", () => {
		const doc = {
			id: "doc-1",
			entityType: "ATHLETE",
			entityId: "123",
			docType: "PHOTO",
			fileName: "photo.jpg",
			contentType: "image/jpeg",
			fileSize: 2048,
			downloadUrl: "https://s3.example.com/photo.jpg",
			uploadedAt: "2024-01-15T10:00:00Z",
		};

		render(<DocumentUpload {...defaultProps} currentDocument={doc} />);

		const thumbnail = screen.getByRole("button", { name: "Ver em tamanho grande" });
		expect(thumbnail.querySelector("img")).toHaveAttribute(
			"src",
			"https://s3.example.com/photo.jpg",
		);
	});

	it("should upload file successfully", async () => {
		const onUploadComplete = vi.fn();
		const confirmedDoc = { id: "new-doc", docType: "CITIZEN_CARD", fileName: "cc.pdf" };

		mockRequestUploadUrl.mockResolvedValue({
			documentId: "new-doc",
			uploadUrl: "https://s3.example.com/put",
			expiresInSeconds: 900,
		});
		mockUploadFileToS3.mockResolvedValue(undefined);
		mockConfirmUpload.mockResolvedValue(confirmedDoc);

		render(
			<DocumentUpload
				{...defaultProps}
				docType="TPTD_CERTIFICATE"
				onUploadComplete={onUploadComplete}
			/>,
		);

		await sendFile(new File(["content"], "cc.pdf", { type: "application/pdf" }));

		await waitFor(() => {
			expect(mockRequestUploadUrl).toHaveBeenCalledWith({
				entityType: "ATHLETE",
				entityId: "123",
				docType: "TPTD_CERTIFICATE",
				fileName: "cc.pdf",
				contentType: "application/pdf",
				fileSize: 7,
			});
		});

		await waitFor(() => {
			expect(onUploadComplete).toHaveBeenCalledWith(confirmedDoc);
		});
		expect(mockConfirmUpload).toHaveBeenCalledWith("new-doc", undefined);
	});

	describe("a new Cartão de Cidadão", () => {
		const nextYear = `${Number(todayIso().slice(0, 4)) + 1}-12-31`;

		async function chooseCard() {
			mockRequestUploadUrl.mockResolvedValue({
				documentId: "card",
				uploadUrl: "https://s3.example.com/put",
				expiresInSeconds: 900,
			});
			mockUploadFileToS3.mockResolvedValue(undefined);
			mockConfirmUpload.mockResolvedValue({ id: "card" });
			return pick(new File(["content"], "cc.pdf", { type: "application/pdf" }));
		}

		it("uploads a card without its expiry date", async () => {
			const onUploadComplete = vi.fn();
			render(<DocumentUpload {...defaultProps} onUploadComplete={onUploadComplete} />);

			const dialog = await chooseCard();
			await userEvent.click(within(dialog).getByRole("button", { name: "Enviar" }));

			await waitFor(() => expect(onUploadComplete).toHaveBeenCalledWith({ id: "card" }));
			expect(mockConfirmUpload).toHaveBeenCalledWith("card", undefined);
		});

		it("sends the expiry date with the file when one is given", async () => {
			const onUploadComplete = vi.fn();
			render(<DocumentUpload {...defaultProps} onUploadComplete={onUploadComplete} />);

			const dialog = await chooseCard();
			expect(mockRequestUploadUrl).not.toHaveBeenCalled();
			const send = within(dialog).getByRole("button", { name: "Enviar" });

			await userEvent.type(within(dialog).getByLabelText(/Válido até/), nextYear);
			await userEvent.click(send);

			await waitFor(() => expect(onUploadComplete).toHaveBeenCalledWith({ id: "card" }));
			expect(mockConfirmUpload).toHaveBeenCalledWith("card", nextYear);
			expect(screen.queryByRole("dialog")).toBeNull();
		});

		it("refuses an expiry date in the past and warns about it", async () => {
			render(<DocumentUpload {...defaultProps} />);

			const dialog = await chooseCard();
			await userEvent.type(within(dialog).getByLabelText(/Válido até/), "2020-01-31");

			expect(within(dialog).getByRole("button", { name: "Enviar" })).toBeDisabled();
			expect(within(dialog).getByText(/já expirou/)).toBeInTheDocument();
		});

		it("warns when the card expires before the season ends", async () => {
			render(<DocumentUpload {...defaultProps} />);

			const dialog = await chooseCard();
			await userEvent.type(within(dialog).getByLabelText(/Válido até/), todayIso());

			expect(within(dialog).getByRole("button", { name: "Enviar" })).toBeEnabled();
			expect(within(dialog).getByRole("status")).toBeInTheDocument();
		});

		it("uploads nothing when cancelled", async () => {
			render(<DocumentUpload {...defaultProps} />);

			const dialog = await chooseCard();
			await userEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));

			expect(screen.queryByRole("dialog")).toBeNull();
			expect(mockRequestUploadUrl).not.toHaveBeenCalled();
		});
	});

	it("keeps a failed upload's reason in the dialog", async () => {
		mockRequestUploadUrl.mockRejectedValue(new Error("Sem ligação"));
		render(<DocumentUpload {...defaultProps} docType="TPTD_CERTIFICATE" />);

		await sendFile(new File(["x"], "c.pdf", { type: "application/pdf" }));

		expect(await within(screen.getByRole("dialog")).findByText("Sem ligação")).toBeInTheDocument();
	});

	it("takes only JPG or PNG for a photo", async () => {
		render(<DocumentUpload {...defaultProps} docType="PHOTO" />);

		expect(screen.getByText("JPG ou PNG, até 10 MB.")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Enviar" }));
		expect(screen.getByLabelText("Ficheiro")).toHaveAttribute("accept", "image/jpeg,image/png");
	});

	it("should display accepted file types info", () => {
		render(<DocumentUpload {...defaultProps} />);

		expect(screen.getByText("JPG, PNG ou PDF, até 10 MB.")).toBeInTheDocument();
	});

	it("should delete document", async () => {
		const user = userEvent.setup();
		const onDelete = vi.fn();
		mockDeleteDocument.mockResolvedValue(undefined);

		const doc = {
			id: "doc-1",
			entityType: "ATHLETE",
			entityId: "123",
			docType: "CITIZEN_CARD",
			fileName: "cc.pdf",
			contentType: "application/pdf",
			fileSize: 1024,
			downloadUrl: "https://s3.example.com/cc.pdf",
			uploadedAt: "2024-01-15T10:00:00Z",
		};

		render(<DocumentUpload {...defaultProps} currentDocument={doc} onDelete={onDelete} />);

		await user.click(screen.getByRole("button", { name: "Eliminar" }));

		// Confirm in the dialog
		await waitFor(() => {
			expect(screen.getByText(/Tem a certeza/)).toBeInTheDocument();
		});
		await user.click(screen.getAllByText("Eliminar")[1]!);

		await waitFor(() => {
			expect(mockDeleteDocument).toHaveBeenCalledWith("doc-1");
			expect(onDelete).toHaveBeenCalled();
		});
	});

	it("should be disabled when disabled prop is true", () => {
		render(<DocumentUpload {...defaultProps} disabled />);

		expect(screen.queryByRole("button", { name: "Enviar" })).not.toBeInTheDocument();
	});

	describe("with another source", () => {
		const doc = {
			id: "doc-1",
			entityType: "COACH",
			entityId: "c1",
			docType: "PHOTO",
			fileName: "me.pdf",
			contentType: "application/pdf",
			fileSize: 10,
			downloadUrl: "https://s3.example.com/me.pdf",
			uploadedAt: "2024-01-15T10:00:00Z",
		};

		it("uploads and confirms through the source instead of the admin routes", async () => {
			const source = {
				requestUploadUrl: vi.fn().mockResolvedValue({
					documentId: "d9",
					uploadUrl: "https://s3/x",
					expiresInSeconds: 900,
				}),
				confirmUpload: vi.fn().mockResolvedValue({ ...doc, id: "d9" }),
			};
			mockUploadFileToS3.mockResolvedValue(undefined);
			const onUploadComplete = vi.fn();
			render(
				<DocumentUpload
					{...defaultProps}
					docType="TPTD_CERTIFICATE"
					source={source}
					onUploadComplete={onUploadComplete}
				/>,
			);

			await sendFile(new File(["x"], "foto.png", { type: "image/png" }));

			await waitFor(() => expect(onUploadComplete).toHaveBeenCalledWith({ ...doc, id: "d9" }));
			expect(source.requestUploadUrl).toHaveBeenCalledWith(
				expect.objectContaining({
					docType: "TPTD_CERTIFICATE",
					fileName: "foto.png",
					contentType: "image/png",
				}),
			);
			expect(source.confirmUpload).toHaveBeenCalledWith("d9", undefined);
			expect(mockRequestUploadUrl).not.toHaveBeenCalled();
			expect(mockConfirmUpload).not.toHaveBeenCalled();
		});

		it("offers replacing but not deleting when the source cannot delete", () => {
			const source = { requestUploadUrl: vi.fn(), confirmUpload: vi.fn() };
			render(<DocumentUpload {...defaultProps} currentDocument={doc} source={source} />);

			expect(screen.getByRole("button", { name: "Substituir" })).toBeInTheDocument();
			expect(screen.queryByText("Eliminar")).toBeNull();
		});

		it("deletes through the source when it can", async () => {
			const source = {
				requestUploadUrl: vi.fn(),
				confirmUpload: vi.fn(),
				deleteDocument: vi.fn().mockResolvedValue(undefined),
			};
			const onDelete = vi.fn();
			render(
				<DocumentUpload
					{...defaultProps}
					currentDocument={doc}
					source={source}
					onDelete={onDelete}
				/>,
			);

			await userEvent.click(screen.getByText("Eliminar"));
			await userEvent.click(
				screen.getAllByRole("button", { name: "Eliminar" }).at(-1) as HTMLElement,
			);

			await waitFor(() => expect(source.deleteDocument).toHaveBeenCalledWith("doc-1"));
			expect(mockDeleteDocument).not.toHaveBeenCalled();
			expect(onDelete).toHaveBeenCalled();
		});
	});
});
