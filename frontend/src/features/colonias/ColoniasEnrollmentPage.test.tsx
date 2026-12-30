import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchOpenColoniasEditions } from "@/api/colonias";
import { ColoniasEnrollmentPage } from "./ColoniasEnrollmentPage";

vi.mock("@/api/colonias", () => ({
	fetchOpenColoniasEditions: vi.fn().mockResolvedValue([{ id: "e1" }]),
	submitColoniasEnrollment: vi.fn().mockResolvedValue({}),
}));

async function renderPage() {
	render(
		<MemoryRouter>
			<ColoniasEnrollmentPage />
		</MemoryRouter>,
	);
	await act(async () => {});
}

describe("ColoniasEnrollmentPage - editions", () => {
	afterEach(cleanup);

	it("shows neither the steps nor the banner until the editions are known", () => {
		vi.mocked(fetchOpenColoniasEditions).mockReturnValueOnce(new Promise(() => {}));

		render(
			<MemoryRouter>
				<ColoniasEnrollmentPage />
			</MemoryRouter>,
		);

		expect(screen.getByText("A carregar...")).toBeInTheDocument();
		expect(screen.queryByText("Tipo de inscrição")).toBeNull();
		expect(screen.queryByText("Inscrições fechadas")).toBeNull();
	});

	it("shows only the closed banner when no edition is open", async () => {
		vi.mocked(fetchOpenColoniasEditions).mockResolvedValueOnce([]);

		await renderPage();

		expect(screen.getByText("Inscrições fechadas")).toBeInTheDocument();
		expect(screen.queryByText("Tipo de inscrição")).toBeNull();
		expect(screen.getByRole("link", { name: "Voltar" })).toHaveAttribute("href", "/inscricoes");
	});

	it("offers a way back from the first step", async () => {
		await renderPage();

		expect(screen.getByRole("button", { name: "Voltar" })).toBeInTheDocument();
	});

	it("does not call a failed request closed, and can retry it", async () => {
		vi.mocked(fetchOpenColoniasEditions).mockRejectedValueOnce(new Error("offline"));

		await renderPage();

		expect(screen.queryByText("Inscrições fechadas")).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
		expect(await screen.findByText("Tipo de inscrição")).toBeInTheDocument();
	});
});
