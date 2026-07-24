import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocumentUpload } from "./DocumentUpload";

vi.mock("@/api/documents", () => ({
	requestUploadUrl: vi.fn(),
	uploadFileToS3: vi.fn(),
	confirmUpload: vi.fn(),
	deleteDocument: vi.fn(),
}));

import { confirmUpload, deleteDocument, requestUploadUrl, uploadFileToS3 } from "@/api/documents";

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
		expect(screen.getByText("Clique para selecionar ficheiro")).toBeInTheDocument();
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

		expect(screen.getByText("cc.pdf")).toBeInTheDocument();
		expect(screen.getByText("Descarregar")).toBeInTheDocument();
		expect(screen.getByText("Substituir")).toBeInTheDocument();
		expect(screen.getByText("Eliminar")).toBeInTheDocument();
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

		const img = screen.getByAltText("Cartão de Cidadão");
		expect(img).toHaveAttribute("src", "https://s3.example.com/photo.jpg");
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
		const input = screen.getByLabelText("Upload Cartão de Cidadão");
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

		await user.click(screen.getByText("Eliminar"));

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

		const uploadArea = screen.getByText("Clique para selecionar ficheiro").closest("button");
		expect(uploadArea).toBeDisabled();
	});
});
