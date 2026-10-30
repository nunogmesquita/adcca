import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BackButton } from "./BackButton";

afterEach(cleanup);

describe("BackButton", () => {
	it("links to a page", () => {
		render(
			<MemoryRouter>
				<BackButton to="/inscricoes" />
			</MemoryRouter>,
		);

		expect(screen.getByRole("link", { name: "← Voltar" })).toHaveAttribute("href", "/inscricoes");
	});

	it("runs an action", async () => {
		const onClick = vi.fn();
		render(<BackButton onClick={onClick} />);

		await userEvent.click(screen.getByRole("button", { name: "← Voltar" }));

		expect(onClick).toHaveBeenCalledOnce();
	});

	it("looks the same as a link and as a button", () => {
		render(
			<MemoryRouter>
				<BackButton to="/inscricoes" />
				<BackButton onClick={vi.fn()} />
			</MemoryRouter>,
		);

		expect(screen.getByRole("link").className).toBe(screen.getByRole("button").className);
	});
});
