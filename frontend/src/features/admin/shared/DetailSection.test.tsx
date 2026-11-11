import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DetailSection } from "@/components/ui/DetailSection";

afterEach(() => {
	cleanup();
});

describe("DetailSection", () => {
	it("shows the title with its count and the content", () => {
		render(
			<DetailSection title="Equipas" count={2}>
				conteúdo
			</DetailSection>,
		);

		expect(screen.getByRole("heading", { name: "Equipas (2)" })).toBeInTheDocument();
		expect(screen.getByText("conteúdo")).toBeInTheDocument();
	});

	it("puts an action next to the title", () => {
		render(
			<DetailSection title="Pagamentos" action={<button type="button">Adicionar</button>}>
				conteúdo
			</DetailSection>,
		);

		const title = screen.getByRole("heading", { name: "Pagamentos" });
		expect(title.parentElement).toContainElement(screen.getByRole("button", { name: "Adicionar" }));
	});
});
