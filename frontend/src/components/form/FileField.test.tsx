import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { FileField } from "./FileField";

const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
beforeAll(() => {
	// jsdom has no object URLs.
	URL.createObjectURL = vi.fn(() => "blob:held");
	URL.revokeObjectURL = vi.fn();
});
afterAll(() => {
	URL.createObjectURL = original.create;
	URL.revokeObjectURL = original.revoke;
});
afterEach(cleanup);

const pdf = new File(["x"], "cc.pdf", { type: "application/pdf" });
const png = new File(["x"], "kit.png", { type: "image/png" });

describe("FileField", () => {
	it("offers the drop area while there is no file", async () => {
		const onPick = vi.fn();
		render(<FileField label="CC" kind="document" onPick={onPick} />);

		expect(screen.getByRole("button", { name: "Escolher ficheiro" })).toBeInTheDocument();
		await userEvent.upload(screen.getByLabelText("CC"), pdf);

		expect(onPick).toHaveBeenCalledWith(pdf);
	});

	it("shows the held file as a link and lets it be replaced or removed", async () => {
		const onPick = vi.fn();
		const onRemove = vi.fn();
		render(<FileField label="CC" kind="document" file={pdf} onPick={onPick} onRemove={onRemove} />);

		expect(screen.getByRole("link", { name: "cc.pdf" })).toHaveAttribute("href", "blob:held");
		expect(screen.queryByRole("img")).not.toBeInTheDocument();

		const other = new File(["y"], "novo.pdf", { type: "application/pdf" });
		await userEvent.upload(screen.getByLabelText("CC"), other);
		expect(onPick).toHaveBeenCalledWith(other);

		await userEvent.click(screen.getByRole("button", { name: "Remover" }));
		expect(onRemove).toHaveBeenCalled();
	});

	it("previews an image, the saved one until another is picked", () => {
		const { rerender } = render(
			<FileField
				label="Imagem"
				kind="image"
				current={{ url: "https://s3/kit.jpg" }}
				onPick={vi.fn()}
				previewAlt="Kit"
			/>,
		);
		expect(screen.getByRole("img", { name: "Kit" })).toHaveAttribute("src", "https://s3/kit.jpg");

		rerender(
			<FileField
				label="Imagem"
				kind="image"
				file={png}
				current={{ url: "https://s3/kit.jpg" }}
				onPick={vi.fn()}
				previewAlt="Kit"
			/>,
		);
		expect(screen.getByRole("img", { name: "Kit" })).toHaveAttribute("src", "blob:held");
	});

	it("has no Remover when it cannot be removed", () => {
		render(<FileField label="CC" kind="document" file={pdf} onPick={vi.fn()} />);

		expect(screen.getByRole("button", { name: "Substituir" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Remover" })).not.toBeInTheDocument();
	});

	it("refuses a file of the wrong kind in place of the held one", () => {
		const onPick = vi.fn();
		render(<FileField label="Manual" kind="pdf" file={pdf} onPick={onPick} />);

		fireEvent.change(screen.getByLabelText("Manual"), { target: { files: [png] } });

		expect(onPick).not.toHaveBeenCalled();
		expect(screen.getByRole("alert")).toHaveTextContent("Use PDF.");
	});

	it("waits while the file is sent", () => {
		render(
			<FileField
				label="Esquema"
				kind="image"
				current={{ url: "https://s3/x" }}
				onPick={vi.fn()}
				busy
			/>,
		);

		expect(screen.getByRole("button", { name: "A enviar…" })).toBeDisabled();
	});

	it("enlarges the image preview when it is clicked", async () => {
		render(<FileField label="Emblema" kind="image" file={png} onPick={vi.fn()} />);
		await userEvent.click(screen.getByRole("button", { name: "Ver Emblema" }));
		expect(screen.getByRole("dialog", { name: "Emblema" })).toBeInTheDocument();
	});
});
