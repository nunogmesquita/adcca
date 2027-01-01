import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RichTextEditor } from "./RichTextEditor";

afterEach(cleanup);

describe("RichTextEditor", () => {
	it("renders the toolbar with formatting buttons", () => {
		render(<RichTextEditor value="" onChange={vi.fn()} />);

		expect(screen.getByTitle("Negrito")).toBeInTheDocument();
		expect(screen.getByTitle("Itálico")).toBeInTheDocument();
		expect(screen.getByTitle("Título H2")).toBeInTheDocument();
		expect(screen.getByTitle("Subtítulo H3")).toBeInTheDocument();
		expect(screen.getByTitle("Lista com marcadores")).toBeInTheDocument();
		expect(screen.getByTitle("Lista numerada")).toBeInTheDocument();
		expect(screen.getByTitle("Inserir ligação")).toBeInTheDocument();
	});

	it("renders existing HTML content in the editor", () => {
		render(<RichTextEditor value="<p>Hello <strong>world</strong></p>" onChange={vi.fn()} />);

		expect(screen.getByText("Hello")).toBeInTheDocument();
		expect(screen.getByText("world")).toBeInTheDocument();
	});

	it("renders the toolbar role for accessibility", () => {
		render(<RichTextEditor value="" onChange={vi.fn()} />);

		expect(screen.getByRole("toolbar")).toBeInTheDocument();
	});

	it("toolbar buttons have aria-pressed attribute", () => {
		render(<RichTextEditor value="" onChange={vi.fn()} />);

		const boldButton = screen.getByTitle("Negrito");
		expect(boldButton).toHaveAttribute("aria-pressed");
	});

	it("offers underline and the four alignments", () => {
		render(<RichTextEditor value="" onChange={vi.fn()} />);

		for (const title of [
			"Sublinhado",
			"Alinhar à esquerda",
			"Centrar",
			"Alinhar à direita",
			"Justificar",
		]) {
			expect(screen.getByTitle(title)).toBeInTheDocument();
		}
	});

	it("keeps alignment from existing content", () => {
		const { container } = render(
			<RichTextEditor value='<p style="text-align: center">Centred</p>' onChange={vi.fn()} />,
		);

		expect(container.querySelector(".ProseMirror p")?.getAttribute("style")).toContain("center");
	});

	it("opens the links it writes in a new tab, without telling the other site where from", () => {
		const { container } = render(
			<RichTextEditor value='<p><a href="https://www.fpf.pt">FPF</a></p>' onChange={vi.fn()} />,
		);

		const link = container.querySelector(".ProseMirror a");
		expect(link).toHaveAttribute("href", "https://www.fpf.pt");
		expect(link).toHaveAttribute("target", "_blank");
		expect(link).toHaveAttribute("rel", "noopener noreferrer");
	});

	it("drops a link that would run a script, and keeps its words", () => {
		const { container } = render(
			<RichTextEditor value='<p><a href="javascript:alert(1)">Ver</a></p>' onChange={vi.fn()} />,
		);

		expect(container.querySelector(".ProseMirror")).toHaveTextContent("Ver");
		expect(container.querySelector(".ProseMirror a")).toBeNull();
	});
});
