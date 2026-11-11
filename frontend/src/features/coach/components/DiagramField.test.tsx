import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DiagramField } from "./DiagramField";

afterEach(cleanup);

const png = new File(["x"], "esquema.png", { type: "image/png" });

function show(value: { documentId: string; url: string | null } | null = null) {
	const onUpload = vi.fn().mockResolvedValue({ documentId: "d2", url: "https://s3/d2" });
	const onChange = vi.fn();
	render(
		<DiagramField value={value} exerciseName="Rondo" onUpload={onUpload} onChange={onChange} />,
	);
	return { onUpload, onChange };
}

describe("DiagramField", () => {
	it("uploads a picked image and reports the new diagram", async () => {
		const { onUpload, onChange } = show();
		await userEvent.upload(screen.getByLabelText("Carregar imagem", { selector: "input" }), png);
		await waitFor(() =>
			expect(onChange).toHaveBeenCalledWith({ documentId: "d2", url: "https://s3/d2" }),
		);
		expect(onUpload).toHaveBeenCalledWith(png);
	});

	it("takes an image pasted anywhere on the page", async () => {
		const { onUpload, onChange } = show();
		const paste = new Event("paste", { bubbles: true, cancelable: true });
		Object.defineProperty(paste, "clipboardData", { value: { files: [png] } });
		document.dispatchEvent(paste);
		await waitFor(() => expect(onChange).toHaveBeenCalled());
		expect(onUpload).toHaveBeenCalledWith(png);
	});

	it("ignores pasted text", () => {
		const { onUpload } = show();
		const paste = new Event("paste", { bubbles: true, cancelable: true });
		Object.defineProperty(paste, "clipboardData", { value: { files: [] } });
		document.dispatchEvent(paste);
		expect(onUpload).not.toHaveBeenCalled();
	});

	it("refuses other file types and big images, saying why", () => {
		const { onUpload } = show();
		const input = screen.getByLabelText("Carregar imagem", { selector: "input" });
		fireEvent.change(input, {
			target: { files: [new File(["x"], "a.pdf", { type: "application/pdf" })] },
		});
		expect(screen.getByText("Use uma imagem JPEG, PNG ou WebP.")).toBeInTheDocument();
		const big = new File(["x"], "b.png", { type: "image/png" });
		Object.defineProperty(big, "size", { value: 11 * 1024 * 1024 });
		fireEvent.change(input, { target: { files: [big] } });
		expect(screen.getByText("A imagem pode ter até 10 MB.")).toBeInTheDocument();
		expect(onUpload).not.toHaveBeenCalled();
	});

	it("shows the diagram and offers to replace or remove it", async () => {
		const { onChange } = show({ documentId: "d1", url: "https://s3/d1" });
		expect(screen.getByRole("img", { name: "Esquema do exercício Rondo" })).toHaveAttribute(
			"src",
			"https://s3/d1",
		);
		await userEvent.click(screen.getByRole("button", { name: "Remover" }));
		expect(onChange).toHaveBeenCalledWith(null);
		expect(screen.getByRole("button", { name: "Substituir" })).toBeInTheDocument();
	});

	it("links to tactical-board.com in a new tab", () => {
		show();
		const link = screen.getByRole("link", { name: /tactical-board.com/ });
		expect(link).toHaveAttribute("href", "https://tactical-board.com");
		expect(link).toHaveAttribute("target", "_blank");
		expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
	});

	it("shows the upload error and keeps going", async () => {
		const onUpload = vi.fn().mockRejectedValue(new Error("Sem ligação"));
		render(<DiagramField value={null} exerciseName="x" onUpload={onUpload} onChange={vi.fn()} />);
		await userEvent.upload(screen.getByLabelText("Carregar imagem", { selector: "input" }), png);
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});
});
