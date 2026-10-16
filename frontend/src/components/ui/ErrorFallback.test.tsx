import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ErrorFallback } from "./ErrorFallback";

afterEach(() => {
	cleanup();
});

function renderFallback(onReload?: () => void) {
	return render(
		<MemoryRouter>
			<ErrorFallback onReload={onReload} />
		</MemoryRouter>,
	);
}

describe("ErrorFallback", () => {
	it("announces the problem in Portuguese", () => {
		renderFallback();

		expect(screen.getByRole("alert")).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: "Falhou uma jogada" })).toBeInTheDocument();
		expect(screen.getByText(/contacte-nos/)).toBeInTheDocument();
	});

	it("reloads the page from the button", async () => {
		const onReload = vi.fn();
		renderFallback(onReload);

		await userEvent.click(screen.getByRole("button", { name: "Recarregar a página" }));

		expect(onReload).toHaveBeenCalledTimes(1);
	});

	it("offers a way back to the home page", () => {
		renderFallback();

		expect(screen.getByRole("link", { name: "Ir para o início" })).toHaveAttribute("href", "/");
	});
});
