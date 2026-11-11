import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { confirmUpload, deleteDocument, requestUploadUrl, uploadFileToS3 } from "@/api/documents";
import { DocumentUpload } from "./DocumentUpload";

vi.mock("@/api/documents", () => ({
	requestUploadUrl: vi.fn(),
	uploadFileToS3: vi.fn(),
	confirmUpload: vi.fn(),
	deleteDocument: vi.fn(),
}));

const mockRequestUploadUrl = requestUploadUrl as ReturnType<typeof vi.fn>;
const mockUploadFileToS3 = uploadFileToS3 as ReturnType<typeof vi.fn>;
const mockConfirmUpload = confirmUpload as ReturnType<typeof vi.fn>;
const mockDeleteDocument = deleteDocument as ReturnType<typeof vi.fn>;

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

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
		const user = userEvent.setup();
		const onUploadComplete = vi.fn();
		const confirmedDoc = { id: "new-doc", docType: "CITIZEN_CARD", fileName: "cc.pdf" };

		mockRequestUploadUrl.mockResolvedValue({
			documentId: "new-doc",
			uploadUrl: "https://s3.example.com/put",
			expiresInSeconds: 900,
		});
		mockUploadFileToS3.mockResolvedValue(undefined);
		mockConfirmUpload.mockResolvedValue(confirmedDoc);

		render(<DocumentUpload {...defaultProps} onUploadComplete={onUploadComplete} />);

		const file = new File(["content"], "cc.pdf", { type: "application/pdf" });
		const input = screen.getByLabelText("Escolher ficheiro para Cartão de Cidadão");
		await user.upload(input, file);

		await waitFor(() => {
			expect(mockRequestUploadUrl).toHaveBeenCalledWith({
				entityType: "ATHLETE",
				entityId: "123",
				docType: "CITIZEN_CARD",
				fileName: "cc.pdf",
				contentType: "application/pdf",
				fileSize: 7,
			});
		});

		await waitFor(() => {
			expect(onUploadComplete).toHaveBeenCalledWith(confirmedDoc);
		});
	});

	it("should display accepted file types info", () => {
		render(<DocumentUpload {...defaultProps} />);

		expect(screen.getByText(/JPG, PNG ou PDF/)).toBeInTheDocument();
		expect(screen.getByText(/máx. 10 MB/)).toBeInTheDocument();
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
		await user.click(screen.getAllByText("Eliminar")[1]);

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
				<DocumentUpload {...defaultProps} source={source} onUploadComplete={onUploadComplete} />,
			);

			const file = new File(["x"], "foto.png", { type: "image/png" });
			await userEvent.upload(
				screen.getByLabelText("Escolher ficheiro para Cartão de Cidadão"),
				file,
			);

			await waitFor(() => expect(onUploadComplete).toHaveBeenCalledWith({ ...doc, id: "d9" }));
			expect(source.requestUploadUrl).toHaveBeenCalledWith(
				expect.objectContaining({
					docType: "CITIZEN_CARD",
					fileName: "foto.png",
					contentType: "image/png",
				}),
			);
			expect(source.confirmUpload).toHaveBeenCalledWith("d9");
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
