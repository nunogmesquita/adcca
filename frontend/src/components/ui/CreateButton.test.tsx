import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CreateButton } from "./CreateButton";

function setPhone(isPhone: boolean) {
	vi.stubGlobal(
		"matchMedia",
		(query: string) =>
			({
				matches: isPhone && query.includes("max-width: 767px"),
				addEventListener: () => {},
				removeEventListener: () => {},
			}) as unknown as MediaQueryList,
	);
}

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

describe("CreateButton", () => {
	it("shows a plus and the label on wide screens", async () => {
		setPhone(false);
		const onClick = vi.fn();
		render(<CreateButton label="Novo exercício" onClick={onClick} />);
		const button = screen.getByRole("button", { name: /Novo exercício/ });
		expect(button).toHaveTextContent("add");
		await userEvent.click(button);
		expect(onClick).toHaveBeenCalledOnce();
	});

	it("collapses to a square plus on a phone, still named by its label", () => {
		setPhone(true);
		render(<CreateButton label="Novo exercício" onClick={() => {}} />);
		const button = screen.getByRole("button", { name: "Novo exercício" });
		expect(button).toHaveClass("h-11", "w-11");
		expect(button).not.toHaveTextContent("Novo");
	});

	it("renders a link when given a route", () => {
		setPhone(true);
		render(
			<MemoryRouter>
				<CreateButton label="Nova jogada" to="/treinador/biblioteca/jogadas/nova" />
			</MemoryRouter>,
		);
		expect(screen.getByRole("link", { name: "Nova jogada" })).toHaveAttribute(
			"href",
			"/treinador/biblioteca/jogadas/nova",
		);
	});

	it("keeps its label inside a section, even on a phone", () => {
		setPhone(true);
		render(<CreateButton label="Nova avaliação" inSection onClick={() => {}} />);
		expect(screen.getByRole("button")).toHaveTextContent("Nova avaliação");
	});
});
