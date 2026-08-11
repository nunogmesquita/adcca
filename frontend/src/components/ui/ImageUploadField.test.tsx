import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImageUploadField } from "./ImageUploadField";

vi.mock("@/api/documents", () => ({
	requestUploadUrl: vi.fn(),
	uploadFileToS3: vi.fn(),
	confirmUpload: vi.fn(),
}));

import { confirmUpload, requestUploadUrl, uploadFileToS3 } from "@/api/documents";

const mockRequestUploadUrl = requestUploadUrl as ReturnType<typeof vi.fn>;
const mockUploadFileToS3 = uploadFileToS3 as ReturnType<typeof vi.fn>;
const mockConfirmUpload = confirmUpload as ReturnType<typeof vi.fn>;

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("ImageUploadField", () => {
	const defaultProps = {
		imageUrl: null as string | null,
		entityType: "EQUIPMENT_ITEM" as const,
		entityId: "item-123",
		onImageChange: vi.fn(),
	};

	it("renders upload area when no image is set", () => {
		render(<ImageUploadField {...defaultProps} />);

		expect(screen.getByText("Clique para selecionar imagem")).toBeInTheDocument();
		expect(screen.getByText(/JPG, PNG ou WebP/)).toBeInTheDocument();
	});

	it("renders image preview when imageUrl is provided", () => {
		render(
			<ImageUploadField {...defaultProps} imageUrl="/images/equipments/test.jpg" label="Foto" />,
		);

		const img = screen.getByAltText("Foto");
		expect(img).toBeInTheDocument();
		expect(img).toHaveAttribute("src", "/images/equipments/test.jpg");
	});

	it("renders replace and remove buttons when image is set", () => {
		render(<ImageUploadField {...defaultProps} imageUrl="/images/equipments/test.jpg" />);

		expect(screen.getByText("Substituir")).toBeInTheDocument();
		expect(screen.getByText("Remover")).toBeInTheDocument();
	});

	it("calls onImageChange with null when remove is clicked", async () => {
		const onImageChange = vi.fn();
		const user = userEvent.setup();

		render(
			<ImageUploadField
				{...defaultProps}
				imageUrl="/images/equipments/test.jpg"
				onImageChange={onImageChange}
			/>,
		);

		await user.click(screen.getByText("Remover"));

		expect(onImageChange).toHaveBeenCalledWith(null);
	});

	it("uploads file and calls onImageChange with new URL on success", async () => {
		const onImageChange = vi.fn();
		const user = userEvent.setup();

		mockRequestUploadUrl.mockResolvedValue({
			documentId: "doc-1",
			uploadUrl: "https://s3.example.com/put",
			expiresInSeconds: 900,
		});
		mockUploadFileToS3.mockResolvedValue(undefined);
		mockConfirmUpload.mockResolvedValue({
			id: "doc-1",
			downloadUrl: "https://s3.example.com/image.jpg",
		});

		render(<ImageUploadField {...defaultProps} onImageChange={onImageChange} />);

		const file = new File(["img"], "photo.jpg", { type: "image/jpeg" });
		const input = screen.getByLabelText("Imagem do artigo");
		await user.upload(input, file);

		await waitFor(() => {
			expect(mockRequestUploadUrl).toHaveBeenCalledWith({
				entityType: "EQUIPMENT_ITEM",
				entityId: "item-123",
				docType: "EQUIPMENT_IMAGE",
				fileName: "photo.jpg",
				contentType: "image/jpeg",
				fileSize: 3,
			});
		});

		await waitFor(() => {
			expect(onImageChange).toHaveBeenCalledWith("https://s3.example.com/image.jpg");
		});
	});

	it("shows error for unsupported file type", async () => {
		render(<ImageUploadField {...defaultProps} />);

		const file = new File(["data"], "doc.pdf", { type: "application/pdf" });
		const input = screen.getByLabelText("Imagem do artigo");

		fireEvent.change(input, { target: { files: [file] } });

		expect(
			screen.getByText("Tipo de ficheiro não suportado. Use JPG, PNG ou WebP."),
		).toBeInTheDocument();
	});

	it("disables upload area when disabled prop is true", () => {
		render(<ImageUploadField {...defaultProps} disabled={true} />);

		const uploadArea = screen.getByText("Clique para selecionar imagem").closest("button");
		expect(uploadArea).toBeDisabled();
	});

	it("renders custom label", () => {
		render(<ImageUploadField {...defaultProps} label="Foto do equipamento" />);

		expect(screen.getByText("Foto do equipamento")).toBeInTheDocument();
	});
});
