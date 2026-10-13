import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImagePickerField } from "./ImagePickerField";

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("ImagePickerField", () => {
	const defaultProps = {
		imageUrl: null as string | null,
		onFileSelect: vi.fn(),
		onRemove: vi.fn(),
	};

	it("renders upload area when no image is set", () => {
		render(<ImagePickerField {...defaultProps} />);

		expect(screen.getByText("Clique para selecionar imagem")).toBeInTheDocument();
		expect(screen.getByText(/JPG, PNG ou WebP/)).toBeInTheDocument();
	});

	it("renders image preview when imageUrl is provided", () => {
		render(<ImagePickerField {...defaultProps} imageUrl="https://s3/test.jpg" label="Foto" />);

		const img = screen.getByAltText("Foto");
		expect(img).toBeInTheDocument();
		expect(img).toHaveAttribute("src", "https://s3/test.jpg");
	});

	it("renders replace and remove buttons when image is set", () => {
		render(<ImagePickerField {...defaultProps} imageUrl="https://s3/test.jpg" />);

		expect(screen.getByText("Substituir")).toBeInTheDocument();
		expect(screen.getByText("Remover")).toBeInTheDocument();
	});

	it("calls onRemove when remove is clicked", async () => {
		const onRemove = vi.fn();
		const user = userEvent.setup();

		render(
			<ImagePickerField {...defaultProps} imageUrl="https://s3/test.jpg" onRemove={onRemove} />,
		);

		await user.click(screen.getByText("Remover"));

		expect(onRemove).toHaveBeenCalled();
	});

	it("hands a valid file to onFileSelect without uploading it", async () => {
		const onFileSelect = vi.fn();
		const user = userEvent.setup();

		render(<ImagePickerField {...defaultProps} onFileSelect={onFileSelect} />);

		const file = new File(["img"], "photo.jpg", { type: "image/jpeg" });
		await user.upload(screen.getByLabelText("Imagem do artigo"), file);

		expect(onFileSelect).toHaveBeenCalledWith(file);
	});

	it("shows error for unsupported file type", () => {
		const onFileSelect = vi.fn();
		render(<ImagePickerField {...defaultProps} onFileSelect={onFileSelect} />);

		const file = new File(["data"], "doc.pdf", { type: "application/pdf" });
		fireEvent.change(screen.getByLabelText("Imagem do artigo"), { target: { files: [file] } });

		expect(
			screen.getByText("Tipo de ficheiro não suportado. Use JPG, PNG ou WebP."),
		).toBeInTheDocument();
		expect(onFileSelect).not.toHaveBeenCalled();
	});

	it("shows error for a file over the size limit", () => {
		const onFileSelect = vi.fn();
		render(<ImagePickerField {...defaultProps} onFileSelect={onFileSelect} />);

		const file = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.jpg", { type: "image/jpeg" });
		fireEvent.change(screen.getByLabelText("Imagem do artigo"), { target: { files: [file] } });

		expect(screen.getByText("Ficheiro excede 5 MB.")).toBeInTheDocument();
		expect(onFileSelect).not.toHaveBeenCalled();
	});

	it("disables upload area when disabled prop is true", () => {
		render(<ImagePickerField {...defaultProps} disabled={true} />);

		const uploadArea = screen.getByText("Clique para selecionar imagem").closest("button");
		expect(uploadArea).toBeDisabled();
	});

	it("renders custom label", () => {
		render(<ImagePickerField {...defaultProps} label="Foto do equipamento" />);

		expect(screen.getByText("Foto do equipamento")).toBeInTheDocument();
	});
});
